"use client";
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, File, X, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface FileUploadProps {
  onUploadComplete?: (result: { accepted: number }) => void;
}

export default function FileUpload({ onUploadComplete }: FileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [files, setFiles] = useState<File[]>([]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    setFiles(acceptedFiles);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
    },
    maxFiles: 1,
    multiple: false,
  });

  const handleUpload = async () => {
    if (!files.length) {
      toast.error('Lütfen bir dosya seçin');
      return;
    }

    const file = files[0];
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await api.post('/connectors/import', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      toast.success(`✅ ${response.data.accepted} ticket başarıyla yüklendi!`);
      setFiles([]);
      onUploadComplete?.(response.data);
    } catch (error: any) {
      if (error?.response?.status === 402) {
        toast.error('PRO plan gerekli! Import özelliği PRO kullanıcıları için.');
      } else {
        toast.error(error?.response?.data?.detail || 'Dosya yüklenirken hata oluştu');
      }
    } finally {
      setUploading(false);
    }
  };

  const removeFile = () => {
    setFiles([]);
  };

  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Dosya Yükle</h3>
          <p className="text-sm text-gray-600">
            CSV veya JSON formatında ticket verilerini yükleyin (PRO plan gerekli)
          </p>

          {!files.length ? (
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragActive
                  ? 'border-blue-400 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              {isDragActive ? (
                <p className="text-blue-600">Dosyayı buraya bırakın...</p>
              ) : (
                <div>
                  <p className="text-gray-600 mb-2">
                    Dosyayı sürükleyip bırakın veya tıklayın
                  </p>
                  <p className="text-sm text-gray-400">
                    CSV, JSON dosyaları desteklenir
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {files.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <File className="h-8 w-8 text-blue-600" />
                    <div>
                      <p className="font-medium">{file.name}</p>
                      <p className="text-sm text-gray-500">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={removeFile}
                    disabled={uploading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {files.length > 0 && (
            <div className="flex gap-2">
              <Button
                onClick={handleUpload}
                disabled={uploading}
                className="flex-1"
              >
                {uploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Yükleniyor...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Yükle
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={removeFile}
                disabled={uploading}
              >
                İptal
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
