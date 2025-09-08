const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const jobPostings = [
  {
    title: 'Senior Corporate Lawyer',
    department: 'Corporate Law',
    location: 'Nairobi, Kenya',
    type: 'Full-time',
    experience_level: 'Senior',
    salary_range: 'KSH 200,000 - 350,000',
    description: 'We are seeking an experienced Senior Corporate Lawyer to join our dynamic corporate law team.',
    requirements: ['LLB degree', '8+ years experience', 'Corporate law expertise'],
    benefits: ['Competitive salary', 'Health insurance', 'Professional development']
  },
  {
    title: 'Litigation Associate',
    department: 'Dispute Resolution',
    location: 'Nairobi, Kenya',
    type: 'Full-time',
    experience_level: 'Mid-level',
    salary_range: 'KSH 150,000 - 250,000',
    description: 'We are looking for a talented Litigation Associate to join our dispute resolution team.',
    requirements: ['LLB degree', '3-5 years experience', 'Litigation expertise'],
    benefits: ['Competitive salary', 'Health insurance', 'Court allowances']
  }
];

async function addJobPostingsFixed() {
  try {
    console.log('🚀 Starting to add job postings...');
    console.log('📡 Connecting to:', process.env.SUPABASE_URL);
    
    console.log(`📝 Adding ${jobPostings.length} job postings...`);

    const { data, error } = await supabase
      .from('job_postings')
      .insert(jobPostings)
      .select();

    if (error) {
      console.error('❌ Error adding job postings:', error);
      return;
    }

    console.log(`✅ Successfully added ${data.length} job postings!`);
    
    console.log('\n📋 Added Job Postings:');
    data.forEach((job, index) => {
      console.log(`${index + 1}. ${job.title} - ${job.department}`);
    });

    console.log('\n🎉 Job postings added successfully!');

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

addJobPostingsFixed();
