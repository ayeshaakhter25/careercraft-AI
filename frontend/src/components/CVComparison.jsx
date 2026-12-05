import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './CVComparison.css';
import html2pdf from 'html2pdf.js';
import jsPDF from 'jspdf';

export default function CVComparison({
  apiBase,
  uploadedFilename,
  jdFilename,
  matchResult,
  extractedText,
  addToast
}) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [originalCV, setOriginalCV] = useState('');
  const [improvedCV, setImprovedCV] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [activeTab, setActiveTab] = useState('comparison');
  const [stats, setStats] = useState(null);

  // Load CV text when component mounts
  useEffect(() => {
    // Try to get CV text from extractedText prop first (passed from parent)
    if (extractedText) {
      setOriginalCV(extractedText);
    } else if (matchResult?.extractedText) {
      // Fallback: try from matchResult
      setOriginalCV(matchResult.extractedText);
    }
  }, [extractedText, matchResult]);

  const generateImprovedCV = async () => {
    if (!uploadedFilename) {
      addToast('No CV file found', 'error');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase}/api/cv-improvement`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          resumeFile: uploadedFilename,
          jobFile: jdFilename,
          jobDesc: matchResult?.jobDescription
        })
      });

      const data = await res.json();
      if (res.ok) {
        setImprovedCV(data.improvedCV);
        setSuggestions(data.suggestions || []);
        setStats(data.stats);
        addToast('✨ Improved CV generated!', 'success');
      } else {
        addToast(data.error || 'Failed to generate improved CV', 'error');
      }
    } catch (err) {
      console.error('Error:', err);
      addToast('Network error. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadAsText = (text, filename) => {
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(text));
    element.setAttribute('download', filename);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    addToast('📥 Download started', 'success');
  };

  const getFormattedHTML = (text, type = 'doc') => {
    const isImproved = text === improvedCV;
    const header = isImproved ? 'IMPROVED CV' : 'ORIGINAL CV';
    const color = isImproved ? '#16a34a' : '#3b82f6';

    const cleanText = text
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/#{1,6}\s?/g, '')
      .replace(/`/g, '')
      .trim();

    const htmlContent = cleanText
      .split('\n')
      .map(line => line ? `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>` : '<p></p>')
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Calibri, Arial, sans-serif; line-height: 1.5; color: #2c3e50; margin: 0; padding: 15px; }
          .container { max-width: 8.5in; margin: 0 auto; background: white; padding: 35px; }
          .header { text-align: center; border-bottom: 2px solid ${color}; padding-bottom: 10px; margin-bottom: 25px; }
          .header h1 { margin: 0; color: ${color}; font-size: 20px; font-weight: bold; letter-spacing: 1px; }
          .header .subtitle { color: #7f8c8d; font-size: 11px; margin-top: 5px; }
          .content { font-size: 11pt; }
          .content p { margin: 0 0 6pt 0; }
          .footer { text-align: center; margin-top: 30px; padding-top: 10px; border-top: 1px solid #ecf0f1; font-size: 9px; color: #95a5a6; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${header}</h1>
            <div class="subtitle">Career Craft • ${new Date().toLocaleDateString()}</div>
          </div>
          <div class="content">${htmlContent}</div>
          <div class="footer">Career Craft - CV Optimization Platform</div>
        </div>
      </body>
      </html>
    `;
  };

  const downloadAsDoc = (text, filename) => {
    const html = getFormattedHTML(text, 'doc');
    const blob = new Blob([html], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.replace('.doc', '.docx');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('📥 Download started', 'success');
  };

  const downloadAsPdf = (text, filename) => {
    try {
      const cleanText = text
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/#{1,6}\s?/g, '')
        .replace(/`/g, '')
        .trim();

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 10;
      const contentWidth = pageWidth - 2 * margin;
      let yPosition = margin;

      doc.setTextColor(0, 0, 0);
      doc.setFont('Arial');

      const lines = cleanText.split('\n');
      let idx = 0;

      lines.forEach((line) => {
        if (!line.trim()) {
          yPosition += 1.5;
          idx++;
          return;
        }

        const trimmed = line.trim();

        // Detect main name (first line, usually just name)
        const isMainName = idx === 0 && trimmed.length < 50 && /^[A-Z]/.test(trimmed);

        // Detect section header (all caps)
        const isSectionHeader = /^[A-Z][A-Z\s\-]+$/.test(trimmed) &&
                               trimmed.length > 2 &&
                               trimmed.length < 60 &&
                               trimmed.split(' ').length <= 5 &&
                               !isMainName;

        // Detect job title (has dates)
        const isJobTitle = /\d{4}\s*-\s*(?:Present|\d{4})/.test(trimmed);

        // Detect bullet points
        const isBullet = trimmed.startsWith('•') || trimmed.startsWith('-');

        // Set formatting
        if (isMainName) {
          doc.setFont('Arial', 'bold');
          doc.setFontSize(13);
          yPosition += 1;
        } else if (isSectionHeader) {
          if (yPosition > margin + 15) yPosition += 2;
          doc.setFont('Arial', 'bold');
          doc.setFontSize(10.5);
        } else if (isJobTitle) {
          doc.setFont('Arial', 'bold');
          doc.setFontSize(9.8);
          if (yPosition > margin + 15) yPosition += 1;
        } else if (isBullet) {
          doc.setFont('Arial', 'normal');
          doc.setFontSize(9.2);
          yPosition += 0.2;
        } else {
          doc.setFont('Arial', 'normal');
          doc.setFontSize(9.2);
        }

        // Wrap text with better width
        const wrappedLines = doc.splitTextToSize(trimmed, contentWidth - (isBullet ? 4 : 0));

        wrappedLines.forEach((wrappedLine, lineIdx) => {
          if (yPosition + 5 > pageHeight - margin) {
            doc.addPage();
            yPosition = margin;
          }

          const xPos = isBullet && lineIdx === 0 ? margin + 2 : margin + (isBullet && lineIdx > 0 ? 5 : 0);
          doc.text(wrappedLine, xPos, yPosition);
          yPosition += isSectionHeader ? 4.5 : (isMainName ? 5.5 : 3.8);
        });

        if (isSectionHeader || isMainName) {
          yPosition += 1;
        }

        idx++;
      });

      doc.save(filename);
      addToast('📥 PDF download started', 'success');
    } catch (error) {
      console.error('PDF generation error:', error);
      addToast('Failed to generate PDF', 'error');
    }
  };

  const handleDownloadOriginalTxt = () => {
    downloadAsText(originalCV, 'cv-original.txt');
  };

  const handleDownloadOriginalDoc = () => {
    downloadAsDoc(originalCV, 'cv-original.doc');
  };

  const handleDownloadOriginalPdf = () => {
    downloadAsPdf(originalCV, 'cv-original.pdf');
  };

  const handleDownloadImprovedTxt = () => {
    downloadAsText(improvedCV, 'cv-improved.txt');
  };

  const handleDownloadImprovedDoc = () => {
    downloadAsDoc(improvedCV, 'cv-improved.doc');
  };

  const handleDownloadImprovedPdf = () => {
    downloadAsPdf(improvedCV, 'cv-improved.pdf');
  };

  if (!originalCV) {
    return (
      <div className="cv-comparison-empty">
        <div className="empty-icon">📄</div>
        <h3>No CV to compare</h3>
        <p>Go back to Analysis to upload a CV first.</p>
        <button className="btn btn-primary" onClick={() => navigate('/analysis')}>
          Go to Analysis
        </button>
      </div>
    );
  }

  return (
    <div className="cv-comparison-page">
      {/* Header */}
      <div className="cv-comp-header">
        <h2>✨ CV Optimization</h2>
        <p>Compare your original CV with an AI-improved version tailored to the job</p>
      </div>

      {/* Stats Banner */}
      {stats && (
        <div className="stats-banner">
          <div className="stat-item">
            <span className="stat-label">Matching Skills</span>
            <span className="stat-value">{stats.matchingSkills}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Missing Skills</span>
            <span className="stat-value">{stats.missingSkills}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Original Length</span>
            <span className="stat-value">{stats.originalLength} chars</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Improved Length</span>
            <span className="stat-value">{stats.improvedLength} chars</span>
          </div>
        </div>
      )}

      {/* Generate Button */}
      {!improvedCV && (
        <div className="generate-section">
          <button
            className="btn btn-primary btn-large"
            onClick={generateImprovedCV}
            disabled={loading}
          >
            {loading ? '⏳ Generating...' : '✨ Generate Improved CV'}
          </button>
          <p className="generate-hint">
            Click to generate an AI-optimized version of your CV for this job
          </p>
        </div>
      )}

      {/* Tabs */}
      {improvedCV && (
        <>
          <div className="cv-tabs">
            <button
              className={`tab-btn ${activeTab === 'comparison' ? 'active' : ''}`}
              onClick={() => setActiveTab('comparison')}
            >
              👀 Side-by-Side Comparison
            </button>
            <button
              className={`tab-btn ${activeTab === 'suggestions' ? 'active' : ''}`}
              onClick={() => setActiveTab('suggestions')}
            >
              💡 Improvement Suggestions ({suggestions.length})
            </button>
          </div>

          {/* Comparison View */}
          {activeTab === 'comparison' && (
            <div className="cv-comparison">
              {/* Original CV */}
              <div className="cv-panel cv-original">
                <div className="cv-panel-header">
                  <h3>📄 Original CV</h3>
                  <div className="download-buttons">
                    <button
                      className="btn btn-small btn-ghost"
                      onClick={handleDownloadOriginalTxt}
                      title="Download as text file"
                    >
                      TXT
                    </button>
                    <button
                      className="btn btn-small btn-ghost"
                      onClick={handleDownloadOriginalDoc}
                      title="Download as Word document"
                    >
                      DOC
                    </button>
                    <button
                      className="btn btn-small btn-ghost"
                      onClick={handleDownloadOriginalPdf}
                      title="Download as PDF"
                    >
                      PDF
                    </button>
                  </div>
                </div>
                <div className="cv-content">
                  {originalCV.split('\n').map((line, idx) => (
                    <p key={idx}>{line || <br />}</p>
                  ))}
                </div>
              </div>

              {/* Improved CV */}
              <div className="cv-panel cv-improved">
                <div className="cv-panel-header">
                  <h3>✨ Improved CV</h3>
                  <div className="download-buttons">
                    <button
                      className="btn btn-small btn-primary"
                      onClick={handleDownloadImprovedTxt}
                      title="Download as text file (recommended for re-analysis)"
                    >
                      TXT ✓
                    </button>
                    <button
                      className="btn btn-small btn-primary"
                      onClick={handleDownloadImprovedDoc}
                      title="Download as Word document (for formatting)"
                    >
                      DOC
                    </button>
                    <button
                      className="btn btn-small btn-primary"
                      onClick={handleDownloadImprovedPdf}
                      title="Download as PDF (for sharing)"
                    >
                      PDF
                    </button>
                  </div>
                </div>
                <div className="cv-content improved">
                  {improvedCV.split('\n').map((line, idx) => (
                    <p key={idx}>{line || <br />}</p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Suggestions View */}
          {activeTab === 'suggestions' && (
            <div className="suggestions-container">
              {suggestions.length === 0 ? (
                <div className="no-suggestions">
                  <p>✅ No additional suggestions</p>
                </div>
              ) : (
                suggestions.map((sugg, idx) => (
                  <div
                    key={idx}
                    className={`suggestion-card priority-${sugg.priority}`}
                  >
                    <div className="suggestion-header">
                      <h4>{sugg.title}</h4>
                      <span className={`priority-badge priority-${sugg.priority}`}>
                        {sugg.priority}
                      </span>
                    </div>
                    <p className="suggestion-desc">{sugg.description}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="cv-actions">
            <button
              className="btn btn-primary"
              onClick={() => navigate('/cover')}
            >
              📝 Generate Cover Letter
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => navigate('/results')}
            >
              ← Back to Results
            </button>
          </div>
        </>
      )}
    </div>
  );
}
