const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Use environment variables for Supabase connection
const supabaseUrl = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testJobAPI() {
  try {
    console.log('🔍 Testing Job API...');
    console.log('📡 Connecting to:', supabaseUrl);
    
    // Test 1: Get all jobs (no status filter)
    console.log('\n📝 Test 1: Get all jobs (no status filter)');
    let query = supabase
      .from('job_postings')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    const { data: allJobs, error: allJobsError } = await query;
    
    if (allJobsError) {
      console.error('❌ Error fetching all jobs:', allJobsError);
    } else {
      console.log(`✅ Successfully fetched ${allJobs?.length || 0} jobs (all statuses)`);
      console.log('📊 Status distribution:');
      const statusCounts = {};
      allJobs?.forEach(job => {
        statusCounts[job.status] = (statusCounts[job.status] || 0) + 1;
      });
      Object.entries(statusCounts).forEach(([status, count]) => {
        console.log(`   ${status}: ${count} jobs`);
      });
    }

    // Test 2: Get only active jobs
    console.log('\n📝 Test 2: Get only active jobs');
    const { data: activeJobs, error: activeJobsError } = await supabase
      .from('job_postings')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(50);

    if (activeJobsError) {
      console.error('❌ Error fetching active jobs:', activeJobsError);
    } else {
      console.log(`✅ Successfully fetched ${activeJobs?.length || 0} active jobs`);
    }

    // Test 3: Get only published jobs
    console.log('\n📝 Test 3: Get only published jobs');
    const { data: publishedJobs, error: publishedJobsError } = await supabase
      .from('job_postings')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(50);

    if (publishedJobsError) {
      console.error('❌ Error fetching published jobs:', publishedJobsError);
    } else {
      console.log(`✅ Successfully fetched ${publishedJobs?.length || 0} published jobs`);
    }

    // Test 4: Show sample job data
    console.log('\n📝 Test 4: Sample job data');
    if (allJobs && allJobs.length > 0) {
      const sampleJob = allJobs[0];
      console.log('📋 Sample job:', {
        id: sampleJob.id,
        title: sampleJob.title,
        status: sampleJob.status,
        department: sampleJob.department,
        created_at: sampleJob.created_at
      });
    }

  } catch (error) {
    console.error('❌ Error in testJobAPI:', error);
  }
}

// Run the test
testJobAPI();
