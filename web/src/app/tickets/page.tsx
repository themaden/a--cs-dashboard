"use client";
import { useEffect, useState } from "react";
import { api, setAuth } from "@/lib/api";
import { useAuth } from "@/lib/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Search, Filter, Calendar, Tag, User, MessageSquare, ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";

type Ticket = {
  id: number;
  external_id?: string;
  channel: string;
  subject?: string;
  body: string;
  created_at: string;
  customer_id?: string;
  sentiment: string;
  topics_csv?: string;
};

type TicketsResponse = {
  tickets: Ticket[];
  total?: number;
  page?: number;
  limit?: number;
};

export default function TicketsPage() {
  const { token, workspace } = useAuth();
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  
  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [topicFilter, setTopicFilter] = useState("all");
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);

  // Redirect if not authenticated
  if (!token || !workspace) {
    if (typeof window !== "undefined") {
      router.push("/login");
    }
    return null;
  }

  const fetchTickets = async () => {
    setLoading(true);
    try {
      setAuth(token, workspace.id);
      const response = await api.get<TicketsResponse>("/tickets", {
        params: { limit: 1000 } // Get all tickets for client-side filtering
      });
      setTickets(response.data.tickets || []);
      setError(undefined);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Tickets alınamadı");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [token, workspace]);

  // Filter and paginate tickets
  const filteredTickets = tickets.filter(ticket => {
    const matchesSearch = !searchQuery || 
      ticket.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.body.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.customer_id?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesSentiment = sentimentFilter === "all" || ticket.sentiment === sentimentFilter;
    const matchesChannel = channelFilter === "all" || ticket.channel === channelFilter;
    const matchesTopic = topicFilter === "all" || 
      (ticket.topics_csv && ticket.topics_csv.includes(topicFilter));

    return matchesSearch && matchesSentiment && matchesChannel && matchesTopic;
  });

  const totalPages = Math.ceil(filteredTickets.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedTickets = filteredTickets.slice(startIndex, endIndex);

  const getSentimentBadge = (sentiment: string) => {
    const colors = {
      positive: "bg-green-100 text-green-800",
      negative: "bg-red-100 text-red-800",
      neutral: "bg-gray-100 text-gray-800"
    };
    const labels = {
      positive: "Pozitif",
      negative: "Negatif", 
      neutral: "Nötr"
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[sentiment as keyof typeof colors] || colors.neutral}`}>
        {labels[sentiment as keyof typeof labels] || sentiment}
      </span>
    );
  };

  const getChannelBadge = (channel: string) => {
    const colors = {
      email: "bg-blue-100 text-blue-800",
      chat: "bg-purple-100 text-purple-800",
      phone: "bg-orange-100 text-orange-800",
      whatsapp: "bg-green-100 text-green-800"
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[channel as keyof typeof colors] || 'bg-gray-100 text-gray-800'}`}>
        {channel}
      </span>
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSentimentFilter("all");
    setChannelFilter("all");
    setTopicFilter("all");
    setCurrentPage(1);
  };

  const uniqueChannels = [...new Set(tickets.map(t => t.channel))];
  const uniqueTopics = [...new Set(
    tickets.flatMap(t => t.topics_csv ? t.topics_csv.split(',').map(topic => topic.trim()) : [])
  )].filter(Boolean);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="mr-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Geri
            </Button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                Ticket Listesi
              </h1>
              <p className="text-sm text-gray-500">
                {filteredTickets.length} / {tickets.length} ticket
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Filter className="h-5 w-5 mr-2" />
              Filtreler
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Arama
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Konu, içerik veya müşteri ID'si..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Duygu
                </label>
                <select
                  value={sentimentFilter}
                  onChange={(e) => setSentimentFilter(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="all">Tümü</option>
                  <option value="positive">Pozitif</option>
                  <option value="negative">Negatif</option>
                  <option value="neutral">Nötr</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kanal
                </label>
                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="all">Tümü</option>
                  {uniqueChannels.map(channel => (
                    <option key={channel} value={channel}>
                      {channel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Konu
                </label>
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="all">Tümü</option>
                  {uniqueTopics.map(topic => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button size="sm" onClick={clearFilters} variant="outline">
                Filtreleri Temizle
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Loading / Error States */}
        {loading && (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-2 text-gray-600">Yükleniyor...</p>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md mb-6">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Tickets List */}
        {!loading && !error && (
          <>
            <div className="space-y-4">
              {paginatedTickets.map((ticket) => (
                <Card key={ticket.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <MessageSquare className="h-4 w-4 text-gray-400" />
                          <span className="text-sm text-gray-500">
                            #{ticket.external_id || ticket.id}
                          </span>
                          {getSentimentBadge(ticket.sentiment)}
                          {getChannelBadge(ticket.channel)}
                          {ticket.topics_csv && (
                            <div className="flex gap-1">
                              {ticket.topics_csv.split(',').slice(0, 2).map((topic, idx) => (
                                <span key={idx} className="px-2 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs">
                                  {topic.trim()}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        
                        {ticket.subject && (
                          <h3 className="font-medium text-gray-900 mb-2">
                            {ticket.subject}
                          </h3>
                        )}
                        
                        <p className="text-gray-700 text-sm line-clamp-2 mb-2">
                          {ticket.body}
                        </p>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(ticket.created_at).toLocaleDateString('tr-TR')}
                          </div>
                          {ticket.customer_id && (
                            <div className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {ticket.customer_id}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  {startIndex + 1}-{Math.min(endIndex, filteredTickets.length)} / {filteredTickets.length} ticket
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Önceki
                  </Button>
                  
                  <span className="text-sm text-gray-600">
                    Sayfa {currentPage} / {totalPages}
                  </span>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Sonraki
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Empty State */}
            {paginatedTickets.length === 0 && !loading && (
              <div className="text-center py-12">
                <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Ticket bulunamadı
                </h3>
                <p className="text-gray-600">
                  {filteredTickets.length === 0 && tickets.length > 0
                    ? "Filtre kriterlerinize uygun ticket bulunamadı."
                    : "Henüz hiç ticket yok. Veri içe aktarmayı deneyin."}
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
