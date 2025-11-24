/**
 * Compile All Lawyer Profiles to DOCX
 * This script creates a comprehensive document with all lawyer profiles
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from 'docx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read the profiles data
const profilesData = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, 'ogetto-otachi-frontend/hygraph-migrations/data/profiles.json'),
    'utf8'
  )
);

// Map expertise slugs to names
const expertiseMap = {};
profilesData.Expertise.forEach(exp => {
  expertiseMap[exp.slug] = exp.name;
});

function createDocument() {
  const sections = [];
  const lawyers = profilesData.Person;

  // Title Page
  sections.push(
    new Paragraph({
      text: 'Ogetto, Otachi & Company Advocates',
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      text: 'Legal Team Profiles',
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated: ${new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}`,
          italics: true,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Total Legal Professionals: ${lawyers.length}`,
          bold: true,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 600 },
    })
  );

  // Table of Contents
  sections.push(
    new Paragraph({
      text: 'Table of Contents',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    })
  );

  lawyers.forEach((lawyer, index) => {
    sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `${index + 1}. ${lawyer.fullName}`,
          }),
          new TextRun({
            text: ` - ${lawyer.headlineTitle}`,
            italics: true,
          }),
        ],
        spacing: { after: 100 },
      })
    );
  });

  sections.push(new Paragraph({ text: '', spacing: { after: 400 } }));

  // Individual Lawyer Profiles
  lawyers.forEach((lawyer, index) => {
    // Page break before each profile (except first)
    if (index > 0) {
      sections.push(
        new Paragraph({
          text: '',
          pageBreakBefore: true,
        })
      );
    }

    // Lawyer Name
    sections.push(
      new Paragraph({
        text: lawyer.fullName,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 200 },
      })
    );

    // Headline Title
    sections.push(
      new Paragraph({
        children: [
          new TextRun({
            text: lawyer.headlineTitle,
            italics: true,
            size: 24, // 12pt
          }),
        ],
        spacing: { after: 300 },
      })
    );

    // Licence Number
    if (lawyer.licenceNumber) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'Licence Number: ',
              bold: true,
            }),
            new TextRun({
              text: lawyer.licenceNumber,
            }),
          ],
          spacing: { after: 200 },
        })
      );
    }

    // Profile Summary
    sections.push(
      new Paragraph({
        text: 'Profile Summary',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 300, after: 200 },
      })
    );

    // Split long profile summaries into paragraphs
    const summaryParagraphs = lawyer.profileSummary.split('\n\n');
    summaryParagraphs.forEach(para => {
      sections.push(
        new Paragraph({
          text: para.trim(),
          spacing: { after: 150 },
          alignment: AlignmentType.JUSTIFIED,
        })
      );
    });

    // Areas of Expertise
    if (lawyer.areasOfExpertise && lawyer.areasOfExpertise.length > 0) {
      sections.push(
        new Paragraph({
          text: 'Areas of Expertise',
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 200 },
        })
      );

      lawyer.areasOfExpertise.forEach(slug => {
        const expertiseName = expertiseMap[slug] || slug;
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `• ${expertiseName}`,
              }),
            ],
            spacing: { after: 100 },
          })
        );
      });
    }

    // Departments
    if (lawyer.departments && lawyer.departments.length > 0) {
      sections.push(
        new Paragraph({
          text: 'Departments',
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 200 },
        })
      );

      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: lawyer.departments.join(', '),
            }),
          ],
          spacing: { after: 200 },
        })
      );
    }

    // Languages
    if (lawyer.languages && lawyer.languages.length > 0) {
      sections.push(
        new Paragraph({
          text: 'Languages',
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 200 },
        })
      );

      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: lawyer.languages.join(', '),
            }),
          ],
          spacing: { after: 200 },
        })
      );
    }

    // Professional Tags/Qualifications
    if (lawyer.tags && lawyer.tags.length > 0) {
      sections.push(
        new Paragraph({
          text: 'Professional Qualifications',
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 200 },
        })
      );

      lawyer.tags.forEach(tag => {
        sections.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `• ${tag}`,
              }),
            ],
            spacing: { after: 100 },
          })
        );
      });
    }

    // LinkedIn
    if (lawyer.linkedinUrl) {
      sections.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'LinkedIn: ',
              bold: true,
            }),
            new TextRun({
              text: lawyer.linkedinUrl,
              color: '0563C1',
            }),
          ],
          spacing: { before: 200, after: 200 },
        })
      );
    }
  });

  // Final Page - Firm Information
  sections.push(
    new Paragraph({
      text: '',
      pageBreakBefore: true,
    }),
    new Paragraph({
      text: 'About Ogetto, Otachi & Company Advocates',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 300 },
    }),
    new Paragraph({
      text: 'A Kenyan law firm with expertise in litigation, arbitration, corporate & commercial, tax, and public law.',
      spacing: { after: 400 },
      alignment: AlignmentType.JUSTIFIED,
    }),
    new Paragraph({
      text: 'Contact Information',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Ogetto, Otachi & Company Advocates',
          bold: true,
        }),
      ],
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Address:',
          bold: true,
        }),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      text: 'Sifa Towers, 7th Floor',
      spacing: { after: 50 },
    }),
    new Paragraph({
      text: 'Ring Road Kilimani, Lenana Road Junction',
      spacing: { after: 50 },
    }),
    new Paragraph({
      text: 'Nairobi, Kenya',
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Phone: ',
          bold: true,
        }),
        new TextRun({
          text: '+254 20 2722470',
        }),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Email: ',
          bold: true,
        }),
        new TextRun({
          text: 'info@ogettoandotachi.co.ke',
        }),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Website: ',
          bold: true,
        }),
        new TextRun({
          text: 'www.ogettoandotachi.co.ke',
        }),
      ],
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'This document was automatically generated. For the most current information, please visit our website or contact our offices directly.',
          italics: true,
          size: 20, // 10pt font
        }),
      ],
      alignment: AlignmentType.CENTER,
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: sections,
      },
    ],
  });

  return doc;
}

async function main() {
  console.log('📄 Compiling Lawyer Profiles to DOCX...\n');

  try {
    const doc = createDocument();
    const buffer = await Packer.toBuffer(doc);

    const outputPath = path.join(__dirname, 'LAWYER_PROFILES.docx');
    fs.writeFileSync(outputPath, buffer);

    console.log(`✅ DOCX file created successfully!`);
    console.log(`📁 Location: ${outputPath}\n`);
    console.log(`📊 Document contains:`);
    console.log(`   - ${profilesData.Person.length} legal professionals`);
    console.log(`   - Complete profiles with expertise areas`);
    console.log(`   - Professional qualifications and contact information\n`);
  } catch (error) {
    console.error('❌ Error creating DOCX:', error);
    process.exit(1);
  }
}

main();
