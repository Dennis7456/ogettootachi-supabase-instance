const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkBlogPostsSchema() {
  try {
    console.log('🔍 Checking blog_posts table schema...');
    
    // Try to get one record to see the structure
    const { data, error } = await supabase
      .from('blog_posts')
      .select('*')
      .limit(1);
    
    if (error) {
      console.error('❌ Error accessing blog_posts table:', error);
      return;
    }
    
    if (data.length > 0) {
      console.log('✅ blog_posts table structure:');
      console.log(JSON.stringify(data[0], null, 2));
    } else {
      console.log('📋 blog_posts table is empty, checking with a minimal insert...');
      
      // Try to insert a minimal record to see what columns are required
      const { data: insertData, error: insertError } = await supabase
        .from('blog_posts')
        .insert({
          title: 'Test Blog Post',
          content: 'Test content'
        })
        .select();
      
      if (insertError) {
        console.error('❌ Error with minimal insert:', insertError);
      } else {
        console.log('✅ Minimal insert successful, table structure:');
        console.log(JSON.stringify(insertData[0], null, 2));
        
        // Clean up the test record
        await supabase
          .from('blog_posts')
          .delete()
          .eq('title', 'Test Blog Post');
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

checkBlogPostsSchema();
