import React, { useEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Download, FileText, Loader2, Share2 } from 'lucide-react';
import CertificateDocument from './CertificateDocument.jsx';
import {
  certificateKindLabel,
  downloadCertificatePdf,
  downloadCertificatePng,
  verificationUrl
} from '../lib/certificate.js';

export default function CertificatePreview({ certificate, toast, isRevoked = false }) {
  const documentRef = useRef(null);
  const stageRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const resize = () => {
      const width = stage.clientWidth;
      setScale(Math.min(1, Math.max(0.28, width / 794)));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const download = async kind => {
    setDownloading(kind);
    try {
      const name = `${certificate.name}-${certificate.kind === 'champion' ? 'Champion' : 'Advancement'}-${certificate.verify_code}`;
      if (kind === 'pdf') await downloadCertificatePdf(documentRef.current, name);
      else await downloadCertificatePng(documentRef.current, name);
      toast?.({ body: `${kind.toUpperCase()} 已开始下载`, type: 'success' });
    } catch (error) {
      toast?.({ body: error.message || '证书导出失败', type: 'error' });
    } finally {
      setDownloading('');
    }
  };

  const share = async () => {
    const url = verificationUrl(certificate.verify_code);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${certificate.name} · ${certificateKindLabel(certificate.kind)}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast?.({ body: '验证链接已复制', type: 'success' });
      }
    } catch (error) {
      if (error?.name !== 'AbortError') toast?.({ body: '无法分享验证链接', type: 'error' });
    }
  };

  return (
    <div className="certificate-preview">
      <div className="certificate-preview-bar">
        <div className="certificate-preview-title">
          <Badge
            label={certificateKindLabel(certificate.kind)}
            variant={certificate.kind === 'champion' ? 'yellow' : 'blue'}
          />
          <span>{certificate.verify_code}</span>
        </div>
        <div className="certificate-preview-actions">
          <Button
            label={downloading === 'png' ? '导出中' : 'PNG'}
            variant="primary"
            size="sm"
            icon={downloading === 'png' ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
            isDisabled={Boolean(downloading) || isRevoked}
            onClick={() => download('png')}
          />
          <Button
            label={downloading === 'pdf' ? '导出中' : 'PDF'}
            variant="secondary"
            size="sm"
            icon={downloading === 'pdf' ? <Loader2 size={14} className="spin" /> : <FileText size={14} />}
            isDisabled={Boolean(downloading) || isRevoked}
            onClick={() => download('pdf')}
          />
          <Button
            label="分享"
            variant="ghost"
            size="sm"
            icon={<Share2 size={14} />}
            onClick={share}
          />
        </div>
      </div>

      <div className="certificate-stage" ref={stageRef}>
        <div
          className="certificate-scaler"
          style={{ width: `${794 * scale}px`, height: `${1123 * scale}px` }}
        >
          <div className="certificate-scale-inner" style={{ transform: `scale(${scale})` }}>
            <CertificateDocument ref={documentRef} certificate={certificate} />
          </div>
        </div>
      </div>
    </div>
  );
}
