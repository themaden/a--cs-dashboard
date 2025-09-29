# =============================================
# AI Customer Success Dashboard - Complete SaaS MVP
# Features: Multi-tenant, Auth, Roles, Subscriptions, AI Pipeline
# =============================================

from fastapi import FastAPI, Body, Depends, HTTPException, status, UploadFile, File, Header, Response
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from enum import Enum
import re, io, csv, json, hashlib
from os import getenv
from collections import Counter
from sqlmodel import SQLModel, Field as SQLField, create_engine, Session, select
from jose import jwt, JWTError
from passlib.context import CryptContext
import pandas as pd
from reportlab.lib.pagesizes import letter, A4
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import inch

# =============================================
# App Configuration
# =============================================
app = FastAPI(title="AI Customer Success Dashboard - Complete SaaS MVP", version="1.0.0")

DATABASE_URL = "sqlite:///./data.db"
engine = create_engine(DATABASE_URL, echo=False)

JWT_SECRET = "dev-secret-change-me-in-production"
JWT_ALG = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

# =============================================
# AI Configuration
# =============================================
class AIProvider(str, Enum):
    RULES = "rules"      # Rule-based (default)
    HF = "hf"            # Hugging Face
    OPENAI = "openai"    # OpenAI API

# HF Model Configuration
HF_MODEL_NAME = "cardiffnlp/twitter-xlm-roberta-base-sentiment"
_hf_pipeline = None

# =============================================
# Database Setup
# =============================================
def init_db():
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session

# =============================================
# Rule-based NLP (Turkish)
# =============================================
def normalize(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[\n\r\t]", " ", text)
    text = re.sub(r"[^a-zçğıöşü0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

POSITIVE_WORDS = {
    "teşekkür","tesekkur","hızlı","hizli","memnun","harika","iyi","mükemmel","super","süper",
    "begendim","beğendim","cozdu","çözdü","yardim","yardım","kolay","hızland","güzel","memnuniyet"
}

NEGATIVE_WORDS = {
    "gecikme","gecikti","gecikiyor","kötü","kotu","iptal","iade","arızalı","arizali",
    "calismiyor","çalışmıyor","hata","rezalet","şikayet","sikayet","gelmedi","kırık","kirik",
    "bekliyorum","ulasamiyorum","sorun","problem","berbat","olmuyor","eksik"
}

TOPIC_LEXICON = {
    "kargo": {"kargo","teslimat","kurye","gecikme","adres","takip","gelmedi","teslim"},
    "iade": {"iade","geri","degisim","değişim","iptal","para","refund","geri_ödeme"},
    "ödeme": {"ödeme","odeme","kart","pos","çekim","cekim","hata","3d","bank","banka","ödül"},
    "ürün": {"ürün","urun","arızalı","arizali","kırık","kirik","bozuk","calismiyor","çalışmıyor","defekt"},
    "üyelik": {"üyelik","uyelik","abonelik","giriş","girış","login","şifre","sifre","hesap","kayıt"},
}

def sentiment_label(text: str) -> str:
    """Rule-based sentiment analysis for Turkish"""
    norm = normalize(text)
    tokens = set(norm.split())
    pos = len(tokens & POSITIVE_WORDS)
    neg = len(tokens & NEGATIVE_WORDS)
    if pos > neg: return "positive"
    if neg > pos: return "negative"
    return "neutral"

def topics_for(text: str) -> List[str]:
    """Rule-based topic extraction for Turkish"""
    norm = normalize(text)
    tokens = set(norm.split())
    scores = []
    for topic, vocab in TOPIC_LEXICON.items():
        score = len(tokens & vocab)
        if score > 0:
            scores.append((topic, score))
    scores.sort(key=lambda x: x[1], reverse=True)
    return [t for t,_ in scores[:3]]  # Top 3 topics

# =============================================
# AI Providers (HF + OpenAI)
# =============================================
def _get_hf_pipeline():
    """Lazy initialization of Hugging Face pipeline"""
    global _hf_pipeline
    if _hf_pipeline is None:
        try:
            from transformers import AutoTokenizer, AutoModelForSequenceClassification, TextClassificationPipeline
            tokenizer = AutoTokenizer.from_pretrained(HF_MODEL_NAME)
            model = AutoModelForSequenceClassification.from_pretrained(HF_MODEL_NAME)
            _hf_pipeline = TextClassificationPipeline(
                model=model, tokenizer=tokenizer, 
                return_all_scores=True, truncation=True
            )
        except Exception as e:
            print(f"HF Model loading failed: {e}")
            return None
    return _hf_pipeline

def hf_sentiment(text: str) -> str:
    """Hugging Face sentiment analysis"""
    pipe = _get_hf_pipeline()
    if not pipe:
        return sentiment_label(text)  # Fallback to rules
    
    try:
        results = pipe(text[:512])[0]  # [{"label":"negative","score":0.8},...]
        label = max(results, key=lambda x: x["score"])["label"].lower()
        # Normalize labels
        if label in ["positive", "neg"]: return "positive"
        elif label in ["negative", "neg"]: return "negative"
        else: return "neutral"
    except Exception:
        return sentiment_label(text)  # Fallback to rules

def hf_topics(text: str) -> List[str]:
    """HF-based topic extraction (using rule-based for now)"""
    return topics_for(text)  # Could integrate KeyBERT/BERTopic here

def openai_sentiment(text: str) -> str:
    """OpenAI sentiment analysis"""
    try:
        from openai import OpenAI
        key = getenv("OPENAI_API_KEY")
        if not key:
            return sentiment_label(text)  # Fallback to rules
        
        client = OpenAI(api_key=key)
        prompt = f"""Classify this customer support message sentiment as exactly one of: positive, neutral, negative.
Return only the sentiment word.

Message: ```{text[:1500]}```"""
        
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role":"user","content":prompt}],
            temperature=0,
            max_tokens=10
        )
        label = response.choices[0].message.content.strip().lower()
        if label not in {"positive","neutral","negative"}:
            label = "neutral"
        return label
    except Exception:
        return sentiment_label(text)  # Fallback to rules

def openai_topics(text: str) -> List[str]:
    """OpenAI topic extraction"""
    try:
        from openai import OpenAI
        key = getenv("OPENAI_API_KEY")
        if not key:
            return topics_for(text)  # Fallback to rules
        
        client = OpenAI(api_key=key)
        prompt = f"""Assign up to 2 topics from this exact list: [kargo, iade, ödeme, ürün, üyelik]
Return as comma-separated list of topics (lowercase Turkish). If none match, return empty.

Message: ```{text[:1500]}```"""
        
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role":"user","content":prompt}],
            temperature=0,
            max_tokens=50
        )
        raw = response.choices[0].message.content.strip().lower()
        topics = [t.strip() for t in raw.split(",") if t.strip()]
        # Security: only allowed topics
        allowed = {"kargo","iade","ödeme","ürün","üyelik","odeme","urun"}
        topics = [("ödeme" if t=="odeme" else "ürün" if t=="urun" else t) 
                 for t in topics if t in allowed]
        return topics[:2]
    except Exception:
        return topics_for(text)  # Fallback to rules

# =============================================
# Database Models
# =============================================
class User(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    email: EmailStr = SQLField(unique=True, index=True)
    password_hash: str
    created_at: datetime = SQLField(default_factory=datetime.utcnow)

class Workspace(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    name: str
    owner_id: int = SQLField(index=True)
    created_at: datetime = SQLField(default_factory=datetime.utcnow)
    # AI Configuration
    ai_provider: str = SQLField(default=AIProvider.RULES)
    ai_model: Optional[str] = SQLField(default=None)

class Membership(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    user_id: int = SQLField(index=True)
    workspace_id: int = SQLField(index=True)
    role: str = "member"  # owner, admin, member
    created_at: datetime = SQLField(default_factory=datetime.utcnow)

class Subscription(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    workspace_id: int = SQLField(index=True, unique=True)
    plan: str = "FREE"          # FREE, PRO
    status: str = "active"      # active, canceled
    current_period_end: Optional[datetime] = None
    created_at: datetime = SQLField(default_factory=datetime.utcnow)

class AnalysisCache(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    workspace_id: int = SQLField(index=True)
    text_hash: str = SQLField(index=True)
    provider: str = SQLField(default=AIProvider.RULES)
    sentiment: Optional[str] = None
    topics_csv: Optional[str] = None
    updated_at: datetime = SQLField(default_factory=datetime.utcnow, index=True)

class Ticket(SQLModel, table=True):
    id: Optional[int] = SQLField(default=None, primary_key=True)
    workspace_id: int = SQLField(index=True)
    external_id: Optional[str] = SQLField(index=True, default=None)
    channel: Optional[str] = SQLField(default="email")
    subject: Optional[str] = SQLField(default=None)
    body: str
    created_at: datetime = SQLField(default_factory=datetime.utcnow, index=True)
    customer_id: Optional[str] = SQLField(default=None, index=True)
    sentiment: str = SQLField(default="neutral", index=True)
    topics_csv: Optional[str] = SQLField(default=None, index=True)

# =============================================
# Pydantic Models
# =============================================
class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    workspaces: List[Dict[str, Any]]

class SignupIn(BaseModel):
    email: EmailStr
    password: str
    workspace_name: str = "My Workspace"

class TicketIn(BaseModel):
    id: Optional[str] = Field(default=None)
    channel: Optional[str] = Field(default="email")
    subject: Optional[str] = None
    body: str
    created_at: Optional[datetime] = None
    customer_id: Optional[str] = None

class IngestResponse(BaseModel):
    accepted: int

class OverviewMetrics(BaseModel):
    total_tickets: int
    sentiment_counts: Dict[str, int]
    top_topics: List[Dict[str, Any]]
    sample_issues: List[str]

class InviteIn(BaseModel):
    email: EmailStr
    role: str = "member"  # member|admin

class RoleUpdateIn(BaseModel):
    user_id: int
    role: str  # owner|admin|member

class CheckoutIn(BaseModel):
    plan: str = "PRO"

class AIConfigIn(BaseModel):
    ai_provider: AIProvider = AIProvider.RULES
    ai_model: Optional[str] = None

# =============================================
# Auth & Security Helpers
# =============================================
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(password: str, hashed: str) -> bool:
    return pwd_context.verify(password, hashed)

def create_access_token(subject: dict, expires_delta: Optional[timedelta] = None):
    to_encode = subject.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALG)

def get_current_user(token: str = Depends(oauth2_scheme), session: Session = Depends(get_session)) -> User:
    cred_exc = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        user_id = payload.get("sub")
        if user_id is None:
            raise cred_exc
    except JWTError:
        raise cred_exc
    
    user = session.get(User, user_id)
    if not user:
        raise cred_exc
    return user

def get_workspace_id(x_workspace_id: Optional[str] = Header(None)) -> int:
    if not x_workspace_id:
        raise HTTPException(status_code=400, detail="X-Workspace-Id header is required")
    try:
        return int(x_workspace_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid X-Workspace-Id")

def assert_membership(user: User, workspace_id: int, session: Session):
    mem = session.exec(select(Membership).where(
        Membership.user_id == user.id,
        Membership.workspace_id == workspace_id
    )).first()
    if not mem:
        raise HTTPException(status_code=403, detail="No access to this workspace")

def require_role(user: User, workspace_id: int, session: Session, allowed: List[str]):
    mem = session.exec(select(Membership).where(
        Membership.user_id == user.id,
        Membership.workspace_id == workspace_id
    )).first()
    if not mem or mem.role not in allowed:
        raise HTTPException(status_code=403, detail="Role not permitted")

def get_subscription(session: Session, workspace_id: int) -> Subscription:
    sub = session.exec(select(Subscription).where(
        Subscription.workspace_id == workspace_id
    )).first()
    if not sub:
        # Create default FREE subscription
        sub = Subscription(workspace_id=workspace_id, plan="FREE", status="active")
        session.add(sub)
        session.commit()
        session.refresh(sub)
    return sub

def require_plan(session: Session, workspace_id: int, needed: str = "PRO"):
    sub = get_subscription(session, workspace_id)
    plans = {"FREE": 0, "PRO": 1}
    if plans.get(sub.plan, 0) < plans.get(needed, 1):
        raise HTTPException(status_code=402, detail=f"{needed} plan required")

# =============================================
# AI Analysis Pipeline
# =============================================
def _hash_text(workspace_id: int, text: str, provider: str) -> str:
    return hashlib.sha256(f"{workspace_id}|{provider}|{text}".encode("utf-8")).hexdigest()

def analyze_with_ai(session: Session, workspace_id: int, text: str) -> tuple[str, List[str], str]:
    """Analyze text with selected AI provider and cache results"""
    # Get workspace settings
    ws = session.get(Workspace, workspace_id)
    provider = (ws.ai_provider or AIProvider.RULES) if ws else AIProvider.RULES
    
    # Check cache
    text_hash = _hash_text(workspace_id, text, provider)
    cached = session.exec(select(AnalysisCache).where(
        AnalysisCache.workspace_id == workspace_id,
        AnalysisCache.text_hash == text_hash,
        AnalysisCache.provider == provider
    )).first()
    
    if cached:
        sentiment = cached.sentiment or "neutral"
        topics = cached.topics_csv.split(",") if cached.topics_csv else []
        return sentiment, topics, provider
    
    # Run AI inference
    if provider == AIProvider.RULES:
        sentiment = sentiment_label(text)
        topics = topics_for(text)[:2]
    elif provider == AIProvider.HF:
        sentiment = hf_sentiment(text)
        topics = hf_topics(text)[:2]
    elif provider == AIProvider.OPENAI:
        sentiment = openai_sentiment(text)
        topics = openai_topics(text)[:2]
    else:
        sentiment = sentiment_label(text)
        topics = topics_for(text)[:2]
    
    # Cache results
    cache_record = AnalysisCache(
        workspace_id=workspace_id,
        text_hash=text_hash,
        provider=provider,
        sentiment=sentiment,
        topics_csv=",".join(topics) if topics else None
    )
    session.add(cache_record)
    session.commit()
    
    return sentiment, topics, provider

# =============================================
# File Import Helpers
# =============================================
HEADER_ALIASES = {
    "ticket id": "id", "requester id": "customer_id", "requester": "customer_id",
    "created at": "created_at", "created_on": "created_at", "created time": "created_at",
    "description": "body", "message": "body", "content": "body",
    "title": "subject", "topic": "subject",
    "via": "channel", "channel type": "channel",
}
STD_KEYS = {"id","channel","subject","body","created_at","customer_id"}

def _normalize_header(header: str) -> str:
    header = header.strip().lower()
    header = header.replace("-", " ").replace("_", " ")
    return HEADER_ALIASES.get(header, header)

def _row_to_ticket(row: dict) -> dict:
    normalized = {_normalize_header(k): (v if v is not None else "") for k,v in row.items()}
    mapped = {k: normalized.get(k) for k in STD_KEYS if k in normalized}
    if not mapped.get("body") and mapped.get("subject"):
        mapped["body"] = mapped["subject"]
    return mapped

def parse_csv_bytes(data: bytes) -> List[TicketIn]:
    text = data.decode("utf-8", errors="ignore")
    file_obj = io.StringIO(text)
    reader = csv.DictReader(file_obj)
    items = []
    for row in reader:
        mapped = _row_to_ticket(row)
        if mapped.get("body"):
            items.append(TicketIn(**mapped))
    return items

def parse_json_bytes(data: bytes) -> List[TicketIn]:
    obj = json.loads(data.decode("utf-8", errors="ignore"))
    if isinstance(obj, dict):
        obj = [obj]
    items = []
    for row in obj:
        if not isinstance(row, dict):
            continue
        mapped = _row_to_ticket(row)
        if mapped.get("body"):
            items.append(TicketIn(**mapped))
    return items

# =============================================
# App Startup
# =============================================
@app.on_event("startup")
def startup():
    init_db()

# =============================================
# Health & Info Endpoints
# =============================================
@app.get("/health")
def health(session: Session = Depends(get_session)):
    ticket_count = len(session.exec(select(Ticket)).all())
    user_count = len(session.exec(select(User)).all())
    workspace_count = len(session.exec(select(Workspace)).all())
    return {
        "status": "ok",
        "tickets": ticket_count,
        "users": user_count,
        "workspaces": workspace_count
    }

# =============================================
# Authentication Endpoints
# =============================================
@app.post("/auth/signup", response_model=TokenOut)
def signup(body: SignupIn, session: Session = Depends(get_session)):
    # Check if user exists
    existing = session.exec(select(User).where(User.email == body.email)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(email=body.email, password_hash=hash_password(body.password))
    session.add(user)
    session.commit()
    session.refresh(user)
    
    # Create workspace
    workspace = Workspace(name=body.workspace_name, owner_id=user.id)
    session.add(workspace)
    session.commit()
    session.refresh(workspace)
    
    # Create membership
    membership = Membership(user_id=user.id, workspace_id=workspace.id, role="owner")
    session.add(membership)
    session.commit()
    
    # Create token
    token = create_access_token({"sub": user.id})
    return {
        "access_token": token,
        "workspaces": [{"id": workspace.id, "name": workspace.name, "role": "owner"}]
    }

@app.post("/auth/login", response_model=TokenOut)
def login(form_data: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(get_session)):
    # Find user
    user = session.exec(select(User).where(User.email == form_data.username)).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Get workspaces
    memberships = session.exec(select(Membership).where(Membership.user_id == user.id)).all()
    workspaces = []
    for mem in memberships:
        ws = session.get(Workspace, mem.workspace_id)
        if ws:
            workspaces.append({"id": ws.id, "name": ws.name, "role": mem.role})
    
    # Create token
    token = create_access_token({"sub": user.id})
    return {"access_token": token, "workspaces": workspaces}

# =============================================
# Workspace Management
# =============================================
@app.get("/workspaces/members")
def list_members(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    members = session.exec(select(Membership).where(Membership.workspace_id == workspace_id)).all()
    result = []
    for mem in members:
        member_user = session.get(User, mem.user_id)
        if member_user:
            result.append({
                "user_id": member_user.id,
                "email": member_user.email,
                "role": mem.role,
                "created_at": mem.created_at.isoformat()
            })
    return {"members": result}

@app.post("/workspaces/invite")
def invite_member(
    body: InviteIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    # Only owner/admin can invite
    require_role(user, workspace_id, session, allowed=["owner","admin"])
    
    # Check if user exists
    target_user = session.exec(select(User).where(User.email == body.email)).first()
    if not target_user:
        # For demo: create user with temp password
        temp_password = "ChangeMe123!"
        target_user = User(email=body.email, password_hash=hash_password(temp_password))
        session.add(target_user)
        session.commit()
        session.refresh(target_user)
    
    # Check if already member
    existing = session.exec(select(Membership).where(
        Membership.user_id == target_user.id,
        Membership.workspace_id == workspace_id
    )).first()
    if existing:
        return {"ok": True, "message": "User already a member"}
    
    # Add membership
    membership = Membership(user_id=target_user.id, workspace_id=workspace_id, role=body.role)
    session.add(membership)
    session.commit()
    
    return {
        "ok": True,
        "message": f"User {body.email} invited/added",
        "temporary_password": "ChangeMe123!" if target_user else None
    }

@app.post("/workspaces/members/role")
def update_member_role(
    body: RoleUpdateIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    # Only owner can change roles
    require_role(user, workspace_id, session, allowed=["owner"])
    
    membership = session.exec(select(Membership).where(
        Membership.user_id == body.user_id,
        Membership.workspace_id == workspace_id
    )).first()
    if not membership:
        raise HTTPException(status_code=404, detail="Member not found")
    
    membership.role = body.role
    session.add(membership)
    session.commit()
    
    return {"ok": True, "user_id": body.user_id, "role": body.role}

# =============================================
# Billing & Subscriptions
# =============================================
@app.post("/billing/checkout")
def billing_checkout(
    body: CheckoutIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    # Only owner/admin can manage billing
    require_role(user, workspace_id, session, allowed=["owner","admin"])
    
    subscription = get_subscription(session, workspace_id)
    subscription.plan = body.plan
    subscription.status = "active"
    subscription.current_period_end = datetime.utcnow() + timedelta(days=30)
    session.add(subscription)
    session.commit()
    session.refresh(subscription)
    
    return {
        "ok": True,
        "plan": subscription.plan,
        "status": subscription.status,
        "current_period_end": subscription.current_period_end.isoformat(),
        "checkout_url": "https://example.com/mock-checkout"
    }

@app.get("/billing/subscription")
def get_billing_subscription(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    subscription = get_subscription(session, workspace_id)
    return {
        "plan": subscription.plan,
        "status": subscription.status,
        "current_period_end": subscription.current_period_end.isoformat() if subscription.current_period_end else None
    }

# =============================================
# AI Configuration
# =============================================
@app.post("/ai/config")
def set_ai_config(
    body: AIConfigIn,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    # Only owner/admin can configure AI
    require_role(user, workspace_id, session, allowed=["owner","admin"])
    
    workspace = session.get(Workspace, workspace_id)
    workspace.ai_provider = body.ai_provider
    workspace.ai_model = body.ai_model
    session.add(workspace)
    session.commit()
    
    return {
        "ok": True,
        "ai_provider": workspace.ai_provider,
        "ai_model": workspace.ai_model
    }

@app.get("/ai/config")
def get_ai_config(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    workspace = session.get(Workspace, workspace_id)
    return {
        "ai_provider": workspace.ai_provider,
        "ai_model": workspace.ai_model
    }

@app.post("/ai/reanalyze")
def ai_reanalyze(
    limit: int = 200,
    force: bool = False,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    # Only owner/admin can reanalyze
    require_role(user, workspace_id, session, allowed=["owner","admin"])
    
    tickets = session.exec(
        select(Ticket)
        .where(Ticket.workspace_id == workspace_id)
        .order_by(Ticket.created_at.desc())
        .limit(limit)
    ).all()
    
    updated = 0
    for ticket in tickets:
        text = f"{ticket.subject or ''} {ticket.body or ''}".strip()
        if not text:
            continue
        
        if not force and ticket.sentiment != "neutral" and ticket.topics_csv:
            continue  # Skip already analyzed
        
        sentiment, topics, provider = analyze_with_ai(session, workspace_id, text)
        ticket.sentiment = sentiment
        ticket.topics_csv = ",".join(topics) if topics else None
        session.add(ticket)
        updated += 1
    
    session.commit()
    return {"ok": True, "updated": updated}

# =============================================
# Ticket Management
# =============================================
@app.post("/tickets/ingest", response_model=IngestResponse)
def ingest_tickets(
    tickets: List[TicketIn] = Body(..., embed=True),
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    count = 0
    for ticket_data in tickets:
        text = f"{ticket_data.subject or ''} {ticket_data.body}"
        sentiment, topics, provider = analyze_with_ai(session, workspace_id, text)
        
        ticket = Ticket(
            workspace_id=workspace_id,
            external_id=ticket_data.id,
            channel=ticket_data.channel,
            subject=ticket_data.subject,
            body=ticket_data.body,
            created_at=ticket_data.created_at or datetime.utcnow(),
            customer_id=ticket_data.customer_id,
            sentiment=sentiment,
            topics_csv=",".join(topics) if topics else None
        )
        session.add(ticket)
        count += 1
    
    session.commit()
    return {"accepted": count}

@app.get("/tickets")
def list_tickets(
    limit: int = 100,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    tickets = session.exec(
        select(Ticket)
        .where(Ticket.workspace_id == workspace_id)
        .order_by(Ticket.created_at.desc())
        .limit(limit)
    ).all()
    
    return {"tickets": [ticket.dict() for ticket in tickets]}

@app.post("/connectors/import", response_model=IngestResponse)
async def import_file(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    # PRO plan required for import
    require_plan(session, workspace_id, needed="PRO")

    data = await file.read()
    filename = (file.filename or "").lower()

    # Parse file
    if filename.endswith(".csv"):
        items = parse_csv_bytes(data)
    elif filename.endswith(".json"):
        items = parse_json_bytes(data)
    else:
        # Auto-detect format
        sample = data[:100].lstrip()
        if sample.startswith(b"[") or sample.startswith(b"{"):
            items = parse_json_bytes(data)
        else:
            items = parse_csv_bytes(data)

    # Process tickets
    count = 0
    for ticket_data in items:
        text = f"{ticket_data.subject or ''} {ticket_data.body}"
        sentiment, topics, provider = analyze_with_ai(session, workspace_id, text)
        
        ticket = Ticket(
            workspace_id=workspace_id,
            external_id=ticket_data.id,
            channel=ticket_data.channel,
            subject=ticket_data.subject,
            body=ticket_data.body,
            created_at=ticket_data.created_at or datetime.utcnow(),
            customer_id=ticket_data.customer_id,
            sentiment=sentiment,
            topics_csv=",".join(topics) if topics else None
        )
        session.add(ticket)
        count += 1
    
    session.commit()
    return {"accepted": count}

# =============================================
# Analytics Endpoints
# =============================================
@app.get("/analytics/overview", response_model=OverviewMetrics)
def analytics_overview(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    tickets = session.exec(select(Ticket).where(Ticket.workspace_id == workspace_id)).all()
    
    # Sentiment counts
    sentiments = Counter(ticket.sentiment for ticket in tickets)
    
    # Topic counts
    topic_counts = Counter()
    for ticket in tickets:
        if ticket.topics_csv:
            first_topic = ticket.topics_csv.split(",")[0]
            if first_topic:
                topic_counts[first_topic] += 1
    
    # Sample negative issues
    samples = []
    for ticket in tickets:
        if ticket.sentiment == "negative":
            text = (ticket.subject or "") + " " + (ticket.body or "")
            text = re.sub(r"\s+", " ", text).strip()
            if text:
                samples.append(text[:180])
    
    top_topics = [{"topic": k, "count": v} for k, v in topic_counts.most_common(5)]
    
    return {
        "total_tickets": len(tickets),
        "sentiment_counts": dict(sentiments),
        "top_topics": top_topics,
        "sample_issues": samples[:5]
    }

@app.get("/analytics/summary")
def analytics_summary(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    tickets = session.exec(select(Ticket).where(Ticket.workspace_id == workspace_id)).all()
    sentiments = Counter(ticket.sentiment for ticket in tickets)
    
    topic_counts = Counter()
    for ticket in tickets:
        if ticket.topics_csv:
            first_topic = ticket.topics_csv.split(",")[0]
            if first_topic:
                topic_counts[first_topic] += 1
    
    total = len(tickets)
    negative = sentiments.get("negative", 0)
    positive = sentiments.get("positive", 0)
    neutral = sentiments.get("neutral", 0)
    
    summary_parts = [
        f"Toplam {total} ticket işlendi.",
        f"Negatif: {negative}, Pozitif: {positive}, Nötr: {neutral}."
    ]
    
    if topic_counts:
        top_topics = ", ".join(f"{k}: {v}" for k, v in topic_counts.most_common(3))
        summary_parts.append(f"En öne çıkan konular → {top_topics}.")
    
    return {"summary": " ".join(summary_parts)}

# =============================================
# Export Endpoints
# =============================================
@app.get("/export/csv")
def export_csv(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    tickets = session.exec(select(Ticket).where(Ticket.workspace_id == workspace_id)).all()
    
    # Create DataFrame
    data = []
    for ticket in tickets:
        data.append({
            'ID': ticket.external_id or ticket.id,
            'Kanal': ticket.channel,
            'Konu': ticket.subject or '',
            'İçerik': ticket.body[:200] + ('...' if len(ticket.body) > 200 else ''),
            'Müşteri ID': ticket.customer_id or '',
            'Duygu': ticket.sentiment,
            'Konular': ticket.topics_csv or '',
            'Tarih': ticket.created_at.strftime('%Y-%m-%d %H:%M')
        })
    
    df = pd.DataFrame(data)
    
    # Create CSV
    output = io.StringIO()
    df.to_csv(output, index=False, encoding='utf-8-sig')
    output.seek(0)
    
    # Return response
    headers = {
        'Content-Disposition': f'attachment; filename="tickets_{datetime.now().strftime("%Y%m%d")}.csv"'
    }
    return Response(
        content=output.getvalue().encode('utf-8-sig'),
        media_type='text/csv',
        headers=headers
    )

@app.get("/export/pdf")
def export_pdf(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
    workspace_id: int = Depends(get_workspace_id)
):
    assert_membership(user, workspace_id, session)
    
    tickets = session.exec(select(Ticket).where(Ticket.workspace_id == workspace_id)).all()
    workspace = session.get(Workspace, workspace_id)
    
    # Create PDF
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4)
    
    # Styles
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=20,
        spaceAfter=30,
        alignment=1  # Center
    )
    
    # Content
    content = []
    
    # Title
    content.append(Paragraph("Ticket Analiz Raporu", title_style))
    content.append(Paragraph(f"Workspace: {workspace.name if workspace else 'Unknown'}", styles['Normal']))
    content.append(Paragraph(f"Rapor Tarihi: {datetime.now().strftime('%d/%m/%Y %H:%M')}", styles['Normal']))
    content.append(Spacer(1, 20))
    
    # Summary statistics
    sentiments = Counter(t.sentiment for t in tickets)
    content.append(Paragraph("Özet İstatistikler", styles['Heading2']))
    content.append(Paragraph(f"Toplam Ticket: {len(tickets)}", styles['Normal']))
    content.append(Paragraph(f"Pozitif: {sentiments.get('positive', 0)}", styles['Normal']))
    content.append(Paragraph(f"Negatif: {sentiments.get('negative', 0)}", styles['Normal']))
    content.append(Paragraph(f"Nötr: {sentiments.get('neutral', 0)}", styles['Normal']))
    content.append(Spacer(1, 20))
    
    # Tickets table
    if tickets:
        content.append(Paragraph("Ticket Detayları", styles['Heading2']))
        
        # Table data
        table_data = [
            ['ID', 'Kanal', 'Duygu', 'Konu', 'Tarih']
        ]
        
        for ticket in tickets[:50]:  # Limit to 50 for PDF size
            table_data.append([
                str(ticket.external_id or ticket.id),
                ticket.channel,
                ticket.sentiment,
                (ticket.subject or '')[:30] + ('...' if len(ticket.subject or '') > 30 else ''),
                ticket.created_at.strftime('%d/%m/%Y')
            ])
        
        # Create table
        table = Table(table_data)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.grey),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ]))
        
        content.append(table)
        
        if len(tickets) > 50:
            content.append(Spacer(1, 10))
            content.append(Paragraph(f"Not: İlk 50 ticket gösterilmiştir. Toplam {len(tickets)} ticket bulunmaktadır.", styles['Normal']))
    
    # Build PDF
    doc.build(content)
    buffer.seek(0)
    
    # Return response
    headers = {
        'Content-Disposition': f'attachment; filename="ticket_raporu_{datetime.now().strftime("%Y%m%d")}.pdf"'
    }
    return Response(
        content=buffer.getvalue(),
        media_type='application/pdf',
        headers=headers
    )

# =============================================
# Main entry point
# =============================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)