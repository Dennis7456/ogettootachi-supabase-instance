import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = 'http://127.0.0.1:54321';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function addSampleLegalResources() {
  try {
    console.log('Adding sample legal resources...');

    const sampleResources = [
      {
        file_name: 'corporate-law-guide.pdf',
        file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_type: 'application/pdf',
        file_size: 13264,
        title: 'Corporate Law Guide',
        description: 'A comprehensive guide to corporate law practices and procedures.',
        category: 'Legal Resources - Guides',
        is_public: true,
      },
      {
        file_name: 'employment-law-handbook.pdf',
        file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_type: 'application/pdf',
        file_size: 25600,
        title: 'Employment Law Handbook',
        description: 'Essential information about employment law and workplace regulations.',
        category: 'Legal Resources - Guides',
        is_public: true,
      },
      {
        file_name: 'property-law-basics.pdf',
        file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_type: 'application/pdf',
        file_size: 18944,
        title: 'Property Law Basics',
        description: 'Fundamental concepts and practices in property law.',
        category: 'Legal Resources - Guides',
        is_public: true,
      },
      {
        file_name: 'litigation-process.pdf',
        file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_type: 'application/pdf',
        file_size: 31232,
        title: 'Litigation Process Overview',
        description: 'Step-by-step guide to the litigation process.',
        category: 'Legal Resources - Case Studies',
        is_public: true,
      },
      {
        file_name: 'firm-brochure.pdf',
        file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_type: 'application/pdf',
        file_size: 40960,
        title: 'Ogetto, Otachi & Co. Advocates - Firm Brochure',
        description: 'Learn about our firm, our team, and our legal services.',
        category: 'Legal Resources - Firm Information',
        is_public: true,
      },
    ];

    // Insert sample resources
    const { data, error } = await supabase
      .from('legal_resources')
      .insert(sampleResources)
      .select();

    if (error) {
      console.error('Error adding sample legal resources:', error);
      return;
    }

    console.log('Successfully added sample legal resources:', data.length);
    console.log('Resources added:', data.map(r => r.title));

  } catch (error) {
    console.error('Error in addSampleLegalResources:', error);
  }
}

// Run the function
addSampleLegalResources();
