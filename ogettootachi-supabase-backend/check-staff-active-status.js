import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'http://127.0.0.1:54321';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkStaffActiveStatus() {
  try {
    console.log('🔍 Checking staff active status...\n');
    
    // Get all staff profiles
    const { data: staffProfiles, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'staff');
    
    if (error) {
      console.error('❌ Error fetching staff profiles:', error);
      return;
    }
    
    console.log(`📊 Found ${staffProfiles.length} staff profiles:\n`);
    
    let activeCount = 0;
    let inactiveCount = 0;
    
    staffProfiles.forEach(profile => {
      const isActive = profile.is_active === true;
      const status = isActive ? '✅ ACTIVE' : '❌ INACTIVE';
      
      if (isActive) activeCount++;
      else inactiveCount++;
      
      console.log(`${status} - ${profile.full_name} (${profile.email})`);
      console.log(`   Role: ${profile.role}`);
      console.log(`   Title: ${profile.title}`);
      console.log(`   is_active: ${profile.is_active}`);
      console.log('');
    });
    
    console.log('📈 Summary:');
    console.log(`   Active staff: ${activeCount}`);
    console.log(`   Inactive staff: ${inactiveCount}`);
    console.log(`   Total staff: ${staffProfiles.length}`);
    
    // Test the exact query that TeamPage uses
    console.log('\n🔍 Testing TeamPage query (role=staff AND is_active=true):');
    const { data: teamPageResults, error: teamPageError } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'staff')
      .eq('is_active', true);
    
    if (teamPageError) {
      console.error('❌ Error with TeamPage query:', teamPageError);
    } else {
      console.log(`✅ TeamPage query returned ${teamPageResults.length} results:`);
      teamPageResults.forEach(profile => {
        console.log(`   - ${profile.full_name} (${profile.email})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

checkStaffActiveStatus().catch(console.error);
