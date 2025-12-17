import jsPDF from 'jspdf';
import { ResearcherData } from '@/types/researcher';

export const generatePDFReport = (data: ResearcherData) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const lineHeight = 7;
  let yPos = margin;

  // Helper function to add text with word wrap
  const addText = (text: string, x: number, size: number = 10, isBold: boolean = false) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    const lines = doc.splitTextToSize(text, pageWidth - 2 * margin);
    doc.text(lines, x, yPos);
    yPos += lines.length * lineHeight;
  };

  // Helper to check if we need a new page
  const checkNewPage = () => {
    if (yPos > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage();
      yPos = margin;
    }
  };

  // Title
  doc.setFillColor(33, 150, 243);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setTextColor(255, 255, 255);
  addText('Research Integrity Evaluation System Report', margin, 20, true);
  doc.setTextColor(0, 0, 0);
  yPos = 50;

  // Researcher Name
  addText(`Researcher: ${data.name}`, margin, 14, true);
  yPos += 5;

  // Overall Score with color coding
  const scoreColor = data.scoreCategory === 'green' ? [76, 175, 80] : 
                     data.scoreCategory === 'yellow' ? [255, 193, 7] : [244, 67, 54];
  doc.setFillColor(scoreColor[0], scoreColor[1], scoreColor[2]);
  doc.rect(margin, yPos, 50, 15, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(`Score: ${data.overallScore}`, margin + 5, yPos + 10);
  doc.setTextColor(0, 0, 0);
  yPos += 25;

  // Key Metrics
  addText('Key Metrics', margin, 14, true);
  yPos += 2;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  const metrics = [
    `Total Publications: ${data.totalPublications}`,
    `Total Citations: ${data.totalCitations.toLocaleString()}`,
    `h-index: ${data.hIndex}`,
    `Retractions: ${data.retractions}`,
  ];

  metrics.forEach(metric => {
    addText(metric, margin + 5, 11);
  });

  yPos += 5;
  checkNewPage();

  // Scoring Explanation (Authoritative)
  addText('Scoring Methodology & Analysis', margin, 14, true);
  yPos += 2;
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;
  
  // Split explanation into paragraphs
  const explanationParagraphs = data.scoringExplanation.split('\n\n');
  explanationParagraphs.forEach(paragraph => {
    if (paragraph.trim()) {
      addText(paragraph.trim(), margin, 10);
      yPos += 3;
      checkNewPage();
    }
  });

  yPos += 5;
  checkNewPage();

  // Detailed Criteria Breakdown
  addText('Detailed Criteria Assessment', margin, 14, true);
  yPos += 2;
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  data.criteria.forEach((criterion, index) => {
    checkNewPage();
    
    addText(`${index + 1}. ${criterion.name}`, margin, 12, true);
    addText(`Score: ${criterion.score}/100 (${criterion.status.toUpperCase()})`, margin + 5, 10);
    addText(`Weight: ${(criterion.weight * 100).toFixed(0)}%`, margin + 5, 10);
    addText(`Evidence: ${criterion.evidence}`, margin + 5, 10);
    
    if (!criterion.available) {
      doc.setTextColor(244, 67, 54);
      addText('⚠ Data not available - score degraded', margin + 5, 10);
      doc.setTextColor(0, 0, 0);
    }
    
    yPos += 5;
  });

  checkNewPage();

  // Retracted Papers Section
  if (data.retractionData && data.retractionData.papers && data.retractionData.papers.length > 0) {
    yPos += 5;
    addText('Retracted Papers', margin, 14, true);
    yPos += 2;
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 8;

    addText(`Total Retractions: ${data.retractionData.count}`, margin, 11, true);
    if (data.retractionData.highConfidenceCount !== undefined) {
      addText(`High Confidence Matches: ${data.retractionData.highConfidenceCount}`, margin + 5, 10);
    }
    if (data.retractionData.needsReviewCount !== undefined && data.retractionData.needsReviewCount > 0) {
      addText(`Needs Manual Review: ${data.retractionData.needsReviewCount}`, margin + 5, 10);
    }
    yPos += 5;

    data.retractionData.papers.forEach((paper, index) => {
      checkNewPage();
      
      doc.setTextColor(244, 67, 54);
      addText(`${index + 1}. ${paper.title}`, margin, 10, true);
      doc.setTextColor(0, 0, 0);
      
      addText(`Year: ${paper.year || 'Unknown'}`, margin + 5, 9);
      if (paper.reason) {
        addText(`Reason: ${paper.reason}`, margin + 5, 9);
      }
      if (paper.matchConfidence) {
        addText(`Match Confidence: ${paper.matchConfidence.toUpperCase()} (${paper.matchMethod || 'N/A'})`, margin + 5, 9);
      }
      if (paper.link) {
        doc.setTextColor(33, 150, 243);
        addText(`Link: ${paper.link}`, margin + 5, 9);
        doc.setTextColor(0, 0, 0);
      }
      yPos += 3;
    });
  }

  checkNewPage();

  // Citation Analysis
  if (data.highestCitedPaper) {
    yPos += 5;
    addText('Citation Analysis', margin, 14, true);
    yPos += 2;
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 8;

    addText('Highest Cited Publication:', margin, 11, true);
    addText(`Title: ${data.highestCitedPaper.title}`, margin + 5, 10);
    addText(`Citations: ${data.highestCitedPaper.citations} | Year: ${data.highestCitedPaper.year}`, margin + 5, 10);
    yPos += 3;
  }

  checkNewPage();

  // Evidence Summary
  yPos += 5;
  addText('Key Findings', margin, 14, true);
  yPos += 2;
  doc.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 8;

  data.evidence.forEach((item, index) => {
    checkNewPage();
    
    const typeColor = item.type === 'positive' ? [76, 175, 80] : 
                     item.type === 'warning' ? [255, 193, 7] : [244, 67, 54];
    doc.setTextColor(typeColor[0], typeColor[1], typeColor[2]);
    addText(`${index + 1}. ${item.title}`, margin, 11, true);
    doc.setTextColor(0, 0, 0);
    addText(item.description, margin + 5, 10);
    yPos += 3;
  });

  // Footer on last page
  doc.setFontSize(8);
  doc.setTextColor(128, 128, 128);
  const footer = `Generated on ${new Date().toLocaleDateString()} | Research Integrity Checker`;
  doc.text(footer, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });

  // Save the PDF
  doc.save(`${data.name.replace(/\s+/g, '_')}_Research_Integrity_Report.pdf`);
};
