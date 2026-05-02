import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const handleExportMOMPDF = (momData, ProjectDetails, notify) => {
  try {
    const doc = new jsPDF();
    
    // Add title
    doc.setFontSize(20);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(99, 102, 241); // Purple color
    doc.text('Minutes of Meeting (MOM)', 105, 20, { align: 'center' });
    
    // Add a decorative line under title
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.5);
    doc.line(20, 25, 190, 25);
    
    // Add company details section
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(60, 60, 60);
    doc.text('Project Information', 14, 35);
    
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(80, 80, 80);
    
    const companyName = ProjectDetails?.companyName || 'N/A';
    const projectName = ProjectDetails?.projectName || 'N/A';
    const projectDescription = ProjectDetails?.projectDescription || 'N/A';
    
    // Company Name
    doc.text(`Company Name: ${companyName}`, 14, 43);
    
    // Project Name
    doc.text(`Project Name: ${projectName}`, 14, 50);
    
    // Project Description (with text wrapping)
    const descriptionLines = doc.splitTextToSize(`Project Description: ${projectDescription}`, 180);
    doc.text(descriptionLines, 14, 57);
    
    // Calculate starting Y position for table based on description length
    const startY = 57 + (descriptionLines.length * 5) + 5;
    
    // Add a separator line
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(14, startY, 196, startY);
    
    // Prepare MOM data for table
    const momTableData = [
      ['Date', momData.date || '-'],
      ['Start Time', momData.startTime || '-'],
      ['End Time', momData.endTime || '-'],
      ['Agenda', momData.agenda || '-'],
      ['Client Responsibilities', momData.clientResponsibilities || '-'],
      ['Host Responsibilities', momData.hostResponsibilities || '-'],
      ['Final Outcome', momData.finalOutcome || '-'],
    ];
    
    // Add MOM Details section header
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(60, 60, 60);
    doc.text('Meeting Details', 14, startY + 8);
    
    // Add table using autoTable
    autoTable(doc, {
      startY: startY + 12,
      head: [['Field', 'Details']],
      body: momTableData,
      theme: 'striped',
      headStyles: {
        fillColor: [99, 102, 241], // Purple color
        textColor: 255,
        fontStyle: 'bold',
        fontSize: 11,
        halign: 'center',
      },
      styles: {
        fontSize: 10,
        cellPadding: 4,
        lineColor: [200, 200, 200],
        lineWidth: 0.1,
      },
      columnStyles: {
        0: { 
          cellWidth: 55, 
          fontStyle: 'bold',
          fillColor: [245, 247, 250],
          textColor: [60, 60, 60],
        },
        1: { 
          cellWidth: 125,
          textColor: [80, 80, 80],
        },
      },
      alternateRowStyles: {
        fillColor: [250, 250, 252],
      },
    });
    
    // Add footer with date and page numbers
    const pageCount = doc.internal.getNumberOfPages();
    const currentDate = new Date().toLocaleDateString('en-GB');
    
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      
      // Add page number
      doc.setFontSize(9);
      doc.setTextColor(128);
      doc.text(
        `Page ${i} of ${pageCount}`,
        105,
        doc.internal.pageSize.height - 10,
        { align: 'center' }
      );
      
      // Add generation date
      doc.text(
        `Generated on: ${currentDate}`,
        14,
        doc.internal.pageSize.height - 10
      );
    }
    
    // Save the PDF with a clean filename
    const sanitizeFileName = (name) => {
      return name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    };
    
    const fileName = `MOM_${sanitizeFileName(companyName)}_${momData.date || 'date'}.pdf`;
    doc.save(fileName);
    
    // Show success notification
    if (notify) {
      notify({
        title: "Success",
        message: "MOM exported as PDF successfully!",
      });
    }
  } catch (error) {
    console.error('Error generating PDF:', error);
    if (notify) {
      notify({
        title: "Error",
        message: "Failed to generate PDF. Please try again.",
      });
    }
  }
};

export default handleExportMOMPDF;