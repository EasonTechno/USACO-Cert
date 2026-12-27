import React, { forwardRef, useEffect, useId, useState } from 'react';
import { divisionPath, getVerificationQr } from '../lib/certificate.js';

function WatermarkMark() {
  return <div className="cert-watermark-mark" aria-hidden="true" />;
}

function Badge({ silver = false }) {
  return (
    <div className={`cert-badge${silver ? ' is-silver' : ''}`} aria-hidden="true">
      <img src={silver ? '/assets/cert-mark-silver.png' : '/assets/cert-mark-gold.png'} alt="" />
    </div>
  );
}

function CertificateRail({ certificate, qr, champion, silver }) {
  return (
    <aside className="cert-rail">
      <div className="cert-rail-top">
        <Badge silver={silver} />
        {champion && <div className="cert-rail-champion">CHAMPION</div>}
      </div>
      <div className="cert-rail-bottom">
        <div className="cert-rail-org">
          <strong>USACO</strong>
          <span>CERTIFICATE PROGRAM</span>
        </div>
        <div className="cert-rail-verify">
          {qr ? (
            <div className="cert-rail-qr">
              <img src={qr} alt="Verify certificate" />
            </div>
          ) : null}
          <span className="cert-rail-code">{certificate.verify_code}</span>
          <span className="cert-rail-scan">SCAN TO VERIFY</span>
        </div>
      </div>
    </aside>
  );
}

function Facts({ certificate }) {
  return (
    <div className="cert-facts">
      <div><span>CONTEST</span><strong>{certificate.contest}</strong></div>
      <i aria-hidden="true" />
      <div><span>SEASON</span><strong>{formatSeason(certificate.season)}</strong></div>
      <i aria-hidden="true" />
      <div><span>SCORE</span><strong>{certificate.score}</strong></div>
      <i aria-hidden="true" />
      <div><span>CUTOFF</span><strong>{certificate.cutoff}</strong></div>
    </div>
  );
}

function Signatures() {
  return (
    <div className="cert-signatures">
      <div>
        <span className="signature-line" />
        <strong>Certification Board</strong>
        <small>USACO Certificate Program</small>
      </div>
      <div>
        <span className="signature-line" />
        <strong>Program Director</strong>
        <small>Independent Achievement Record</small>
      </div>
    </div>
  );
}

function formatSeason(value) {
  return String(value || '').replace('-', '\u2013');
}

function nameSizeClass(name = '') {
  if (name.length > 30) return ' is-xlong';
  if (name.length > 22) return ' is-long';
  return '';
}

function CertificateBody({ certificate, champion, qr }) {
  const promotion = divisionPath(certificate.division);
  const school = certificate.school || 'Independent Candidate';
  const platinum = certificate.division === 'Platinum';

  return (
    <div className={`cert-sheet${champion ? ' is-champion' : ''}${platinum ? ' is-platinum' : ''}`}>
      <CertificateRail certificate={certificate} qr={qr} champion={champion} silver={platinum} />
      <main className="cert-main">
        <WatermarkMark />
        <div className="cert-main-inner">
          <div className="cert-eyebrow">UNITED STATES COMPUTING OLYMPIAD</div>
          <h2 className="cert-heading">CERTIFICATE</h2>
          <div className="cert-subheading">{champion ? 'OF EXCELLENCE' : 'OF ADVANCEMENT'}</div>
          {champion && (
            <div className="cert-champion-badge">RANK #1 · PERFECT SCORE · {certificate.division.toUpperCase()}</div>
          )}
          <div className="cert-rule" aria-hidden="true"><span /><i /><span /></div>

          <div className={`cert-name${nameSizeClass(certificate.name)}`}>{certificate.name}</div>
          <div className="cert-from">from <strong>{school}</strong></div>

          <p className="cert-body">
            {champion ? (
              <>
                in recognition of a perfect score in the <strong>{certificate.contest}</strong> during the{' '}
                <strong>{formatSeason(certificate.season)}</strong> season, and for advancing from{' '}
                <strong>{promotion.from}</strong> to <strong>{promotion.to}</strong>.
              </>
            ) : (
              <>
                for advancing from <strong>{promotion.from}</strong> to <strong>{promotion.to}</strong> in the{' '}
                <strong>{formatSeason(certificate.season)}</strong> season, through outstanding performance in the{' '}
                <strong>{certificate.contest}</strong>.
              </>
            )}
          </p>

          {!champion && (
            <div className="cert-promotion">
              <span>{promotion.from.toUpperCase()}</span>
              <i aria-hidden="true" />
              <b>›</b>
              <i aria-hidden="true" />
              <span className="is-to">{promotion.to.toUpperCase()}</span>
            </div>
          )}

          <Facts certificate={certificate} />

          <Signatures />

          <div className="cert-legal">
            <span>ISSUED {String(certificate.date || '').toUpperCase()}</span>
            <span>UNOFFICIAL COMMEMORATIVE · REVIEWED BEFORE ISSUE · NOT VALID FOR ADMISSIONS</span>
          </div>
        </div>
      </main>
    </div>
  );
}

const CertificateDocument = forwardRef(function CertificateDocument({ certificate }, ref) {
  const isChampion = certificate?.kind === 'champion';
  const [qr, setQr] = useState('');

  useEffect(() => {
    let active = true;
    setQr('');
    if (!certificate?.verify_code) return undefined;
    getVerificationQr(certificate.verify_code)
      .then(value => {
        if (active) setQr(value);
      })
      .catch(() => {
        if (active) setQr('');
      });
    return () => {
      active = false;
    };
  }, [certificate?.verify_code]);

  return (
    <div
      ref={ref}
      className={`certificate-document ${isChampion ? 'is-champion' : 'is-advancement'}`}
      data-kind={isChampion ? 'champion' : 'advancement'}
      data-qr-ready={qr ? 'true' : 'false'}
    >
      {certificate?.revoked && <div className="cert-revoked-mark">REVOKED</div>}
      <CertificateBody certificate={certificate} champion={isChampion} qr={qr} />
    </div>
  );
});

export default CertificateDocument;
