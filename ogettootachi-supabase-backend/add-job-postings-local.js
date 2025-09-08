const { createClient } = require('@supabase/supabase-js');

// Use local Supabase configuration
const supabaseUrl = 'http://127.0.0.1:54321';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseKey);

const jobPostings = [
  {
    title: 'Senior Corporate Lawyer',
    department: 'Corporate Law',
    location: 'Nairobi, Kenya',
    employment_type: 'full-time',
    experience_level: 'senior',
    description: 'We are seeking an experienced Senior Corporate Lawyer to join our dynamic corporate law team. The ideal candidate will have extensive experience in corporate transactions, mergers and acquisitions, and corporate governance.',
    requirements: '• Minimum 8 years of experience in corporate law\n• Strong background in M&A transactions\n• Experience with corporate governance matters\n• Excellent analytical and communication skills\n• Ability to work independently and as part of a team\n• LLB degree from a recognized university\n• Admission to the Kenyan Bar',
    benefits: '• Competitive salary package\n• Health insurance coverage\n• Professional development opportunities\n• Flexible working arrangements\n• Annual leave and sick leave\n• Performance-based bonuses',
    status: 'active',
    application_deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    title: 'Litigation Associate',
    department: 'Dispute Resolution',
    location: 'Nairobi, Kenya',
    employment_type: 'full-time',
    experience_level: 'mid',
    description: 'Join our litigation team as a Litigation Associate. You will handle a variety of civil and commercial litigation matters, representing clients in court and providing strategic legal advice.',
    requirements: '• 3-5 years of litigation experience\n• Strong courtroom advocacy skills\n• Experience in civil and commercial litigation\n• Excellent research and writing abilities\n• Ability to manage multiple cases\n• LLB degree from a recognized university\n• Admission to the Kenyan Bar',
    benefits: '• Competitive salary package\n• Health insurance coverage\n• Professional development opportunities\n• Mentorship from senior lawyers\n• Annual leave and sick leave\n• Performance-based bonuses',
    status: 'active',
    application_deadline: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(), // 25 days from now
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    title: 'Tax Law Specialist',
    department: 'Tax Law',
    location: 'Nairobi, Kenya',
    employment_type: 'full-time',
    experience_level: 'senior',
    description: 'We are looking for a Tax Law Specialist to provide expert advice on tax matters, handle tax disputes, and assist clients with tax planning and compliance.',
    requirements: '• Minimum 6 years of experience in tax law\n• Strong knowledge of Kenyan tax legislation\n• Experience in tax dispute resolution\n• Excellent analytical skills\n• Ability to provide strategic tax advice\n• LLB degree from a recognized university\n• Additional tax qualifications preferred',
    benefits: '• Competitive salary package\n• Health insurance coverage\n• Professional development opportunities\n• Flexible working arrangements\n• Annual leave and sick leave\n• Performance-based bonuses',
    status: 'active',
    application_deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(), // 20 days from now
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    title: 'Legal Assistant',
    department: 'General Practice',
    location: 'Nairobi, Kenya',
    employment_type: 'full-time',
    experience_level: 'entry',
    description: 'Join our team as a Legal Assistant to support our lawyers with research, document preparation, and administrative tasks. This is an excellent opportunity for recent law graduates.',
    requirements: '• LLB degree from a recognized university\n• Strong research and writing skills\n• Proficiency in Microsoft Office\n• Excellent organizational abilities\n• Attention to detail\n• Ability to work under pressure\n• Good communication skills',
    benefits: '• Competitive entry-level salary\n• Health insurance coverage\n• Professional development opportunities\n• Mentorship from experienced lawyers\n• Annual leave and sick leave\n• Career growth opportunities',
    status: 'active',
    application_deadline: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(), // 15 days from now
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    title: 'Employment Law Associate',
    department: 'Employment Law',
    location: 'Nairobi, Kenya',
    employment_type: 'full-time',
    experience_level: 'mid',
    description: 'We are seeking an Employment Law Associate to handle employment-related matters, including labor disputes, employment contracts, and workplace compliance issues.',
    requirements: '• 3-5 years of experience in employment law\n• Strong knowledge of labor laws and regulations\n• Experience in employment litigation\n• Excellent negotiation skills\n• Ability to provide practical legal advice\n• LLB degree from a recognized university\n• Admission to the Kenyan Bar',
    benefits: '• Competitive salary package\n• Health insurance coverage\n• Professional development opportunities\n• Flexible working arrangements\n• Annual leave and sick leave\n• Performance-based bonuses',
    status: 'active',
    application_deadline: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000).toISOString(), // 18 days from now
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

async function addJobPostings() {
  try {
    console.log('🚀 Starting to add job postings to local Supabase instance...');
    console.log('📡 Connecting to:', supabaseUrl);
    
    console.log(`📝 Adding ${jobPostings.length} job postings...`);

    // Insert all job postings
    const { data, error } = await supabase
      .from('job_postings')
      .insert(jobPostings)
      .select();

    if (error) {
      console.error('❌ Error adding job postings:', error);
      return;
    }

    console.log(`✅ Successfully added ${data.length} job postings!`);
    
    // Display the added job postings
    console.log('\n📋 Added Job Postings:');
    data.forEach((job, index) => {
      console.log(`${index + 1}. ${job.title} - ${job.department}`);
      console.log(`   Location: ${job.location}`);
      console.log(`   Experience Level: ${job.experience_level}`);
      console.log(`   Status: ${job.status}`);
      console.log('');
    });

    console.log('\n🎉 All job postings have been successfully added to your local Supabase instance!');
    console.log('🌐 You can now view these job postings on your careers page at: http://localhost:5173/careers');

  } catch (error) {
    console.error('❌ Error in addJobPostings:', error);
  }
}

// Run the script
addJobPostings();
