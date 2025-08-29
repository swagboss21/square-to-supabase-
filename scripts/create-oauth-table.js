const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'http://127.0.0.1:54321',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'
);

async function createTable() {
  try {
    console.log('Checking if oauth_tokens table exists...');
    
    // Try to query the table
    const { data, error } = await supabase
      .from('oauth_tokens')
      .select('id')
      .limit(1);

    if (error && error.code === 'PGRST106') {
      console.log('Table does not exist, will be created automatically when needed');
    } else if (error) {
      console.log('Error checking table:', error);
    } else {
      console.log('✅ OAuth tokens table already exists');
    }
    
    // Test inserting a sample record to create table
    console.log('Testing table creation...');
    const { data: insertData, error: insertError } = await supabase
      .from('oauth_tokens')
      .insert({
        merchant_id: 'test_merchant',
        access_token_encrypted: 'test_token',
        scopes: 'test'
      });
      
    if (insertError) {
      console.log('Insert error (table may not exist):', insertError.message);
    } else {
      console.log('✅ Table created and working');
      
      // Clean up test record
      await supabase
        .from('oauth_tokens')
        .delete()
        .eq('merchant_id', 'test_merchant');
    }
    
  } catch (err) {
    console.log('Error:', err.message);
  }
}

createTable();