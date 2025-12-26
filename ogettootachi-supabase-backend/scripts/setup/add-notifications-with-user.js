import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://szbjuskqrfthmjehknly.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6Ymp1c2txcmZ0aG1qZWhrbmx5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0MzU4OTksImV4cCI6MjA2OTAxMTg5OX0.hWqB5s3SO9e38DYIP3Qk_j5iRw8ZbCfR4-SV3kH6JHI';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function addNotificationsWithUser() {
  console.log('Adding notifications with valid user_id...');
  
  try {
    // First, let's try to get a user_id from auth.users
    console.log('1. Checking for existing users...');
    
    // We can't directly query auth.users from the client, so let's try a different approach
    // Let's try to create notifications with a placeholder user_id and see what happens
    
    const testNotifications = [
      {
        user_id: '00000000-0000-0000-0000-000000000000', // Placeholder UUID
        title: 'New Message Received',
        message: 'You have received a new contact message.',
        type: 'message',
        read: false
      },
      {
        user_id: '00000000-0000-0000-0000-000000000000', // Placeholder UUID
        title: 'Appointment Scheduled',
        message: 'A new appointment has been scheduled.',
        type: 'appointment',
        read: false
      }
    ];
    
    console.log('2. Attempting to add notifications...');
    
    for (const notification of testNotifications) {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .insert(notification);
        
        if (error) {
          console.error(`❌ Failed to add notification "${notification.title}":`, error.message);
        } else {
          console.log(`✅ Successfully added notification: ${notification.title}`);
        }
      } catch (err) {
        console.error(`❌ Error adding notification "${notification.title}":`, err.message);
      }
    }
    
    // Check the final count
    console.log('\n3. Checking final notification count...');
    const { data: notifications, error: countError } = await supabase
      .from('notifications')
      .select('*');
    
    if (countError) {
      console.error('❌ Failed to get notification count:', countError.message);
    } else {
      console.log(`✅ Total notifications: ${notifications?.length || 0}`);
    }
    
    console.log('\n✅ Notifications update completed!');
    
  } catch (error) {
    console.error('❌ Failed to add notifications:', error);
  }
}

addNotificationsWithUser();
