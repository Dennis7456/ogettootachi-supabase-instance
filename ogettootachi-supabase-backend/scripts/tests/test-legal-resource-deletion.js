import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = 'http://127.0.0.1:54321';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testLegalResourceDeletion() {
  try {
    console.log('Testing legal resource deletion...');

    // 1. Check current legal resources
    console.log('\n1. Checking current legal resources...');
    const { data: resources, error: fetchError } = await supabase
      .from('legal_resources')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('Error fetching legal resources:', fetchError);
      return;
    }

    console.log(`Found ${resources.length} legal resources:`);
    resources.forEach((resource, index) => {
      console.log(`${index + 1}. ${resource.title} (${resource.file_name})`);
      console.log(`   URL: ${resource.file_url}`);
      console.log(`   Category: ${resource.category}`);
      console.log(`   Created: ${resource.created_at}`);
    });

    // 2. Check storage buckets
    console.log('\n2. Checking storage buckets...');
    const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
    
    if (bucketsError) {
      console.error('Error fetching buckets:', bucketsError);
    } else {
      console.log('Available buckets:');
      buckets.forEach(bucket => {
        console.log(`- ${bucket.name} (public: ${bucket.public})`);
      });
    }

    // 3. Check files in blog-documents bucket
    console.log('\n3. Checking files in blog-documents bucket...');
    const { data: blogFiles, error: blogFilesError } = await supabase.storage
      .from('blog-documents')
      .list();

    if (blogFilesError) {
      console.error('Error fetching blog-documents files:', blogFilesError);
    } else {
      console.log(`Found ${blogFiles.length} files in blog-documents bucket:`);
      blogFiles.forEach((file, index) => {
        console.log(`${index + 1}. ${file.name} (${file.metadata?.size || 'unknown size'} bytes)`);
      });
    }

    // 4. Check files in legal-resources-documents bucket (if it exists)
    console.log('\n4. Checking files in legal-resources-documents bucket...');
    const { data: legalFiles, error: legalFilesError } = await supabase.storage
      .from('legal-resources-documents')
      .list();

    if (legalFilesError) {
      console.log('legal-resources-documents bucket does not exist or is not accessible');
    } else {
      console.log(`Found ${legalFiles.length} files in legal-resources-documents bucket:`);
      legalFiles.forEach((file, index) => {
        console.log(`${index + 1}. ${file.name} (${file.metadata?.size || 'unknown size'} bytes)`);
      });
    }

    // 5. Test deletion of a resource (if any exist)
    if (resources.length > 0) {
      console.log('\n5. Testing deletion of first resource...');
      const testResource = resources[0];
      console.log(`Testing deletion of: ${testResource.title}`);
      
      // Extract filename from URL
      const fileName = testResource.file_url.split('/').pop();
      console.log(`File to delete: ${fileName}`);
      
      // Try to delete from blog-documents bucket
      const { error: deleteError } = await supabase.storage
        .from('blog-documents')
        .remove([fileName]);
      
      if (deleteError) {
        console.error('Error deleting file from blog-documents:', deleteError);
      } else {
        console.log('Successfully deleted file from blog-documents bucket');
      }
      
      // Delete the database record
      const { error: dbDeleteError } = await supabase
        .from('legal_resources')
        .delete()
        .eq('id', testResource.id);
      
      if (dbDeleteError) {
        console.error('Error deleting database record:', dbDeleteError);
      } else {
        console.log('Successfully deleted database record');
      }
    } else {
      console.log('\n5. No resources to test deletion with');
    }

    console.log('\nTest completed!');

  } catch (error) {
    console.error('Error in testLegalResourceDeletion:', error);
  }
}

// Run the test
testLegalResourceDeletion();
