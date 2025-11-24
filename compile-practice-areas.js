/**
 * Script to compile all Practice Areas from the database into a single document
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials. Please check your .env file.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function compilePracticeAreas() {
  console.log('📚 Fetching all practice areas from database...\n');

  try {
    // Fetch all practice areas
    const { data: practiceAreas, error } = await supabase
      .from('practice_areas')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    if (!practiceAreas || practiceAreas.length === 0) {
      console.log('⚠️  No practice areas found in the database.');
      return;
    }

    console.log(`✅ Found ${practiceAreas.length} practice areas\n`);

    // Generate markdown document
    let markdown = `# Practice Areas - Complete Compilation\n\n`;
    markdown += `**Generated:** ${new Date().toLocaleString()}\n`;
    markdown += `**Total Practice Areas:** ${practiceAreas.length}\n\n`;
    markdown += `---\n\n`;

    // Add table of contents
    markdown += `## Table of Contents\n\n`;
    practiceAreas.forEach((area, index) => {
      markdown += `${index + 1}. [${area.title}](#${area.title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')})\n`;
    });
    markdown += `\n---\n\n`;

    // Add each practice area
    practiceAreas.forEach((area, index) => {
      console.log(`📝 Processing: ${area.title}`);
      
      markdown += `## ${index + 1}. ${area.title}\n\n`;
      
      // Add metadata
      markdown += `**ID:** ${area.id}\n`;
      markdown += `**Status:** ${area.is_active ? '✅ Active' : '❌ Inactive'}\n`;
      markdown += `**Created:** ${new Date(area.created_at).toLocaleDateString()}\n`;
      markdown += `**Updated:** ${new Date(area.updated_at).toLocaleDateString()}\n\n`;
      
      // Add description
      if (area.description) {
        markdown += `### Description\n\n`;
        // Clean HTML tags if present
        const cleanDescription = area.description
          .replace(/<[^>]*>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .trim();
        markdown += `${cleanDescription}\n\n`;
      }
      
      // Add content if available
      if (area.content && area.content !== area.description) {
        markdown += `### Detailed Content\n\n`;
        const cleanContent = area.content
          .replace(/<[^>]*>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .trim();
        markdown += `${cleanContent}\n\n`;
      }
      
      markdown += `---\n\n`;
    });

    // Add summary statistics
    markdown += `## Summary Statistics\n\n`;
    markdown += `- **Total Practice Areas:** ${practiceAreas.length}\n`;
    markdown += `- **Active:** ${practiceAreas.filter(a => a.is_active).length}\n`;
    markdown += `- **Inactive:** ${practiceAreas.filter(a => !a.is_active).length}\n`;
    markdown += `- **With Descriptions:** ${practiceAreas.filter(a => a.description).length}\n`;
    markdown += `- **With Content:** ${practiceAreas.filter(a => a.content).length}\n\n`;

    // Save to file
    const outputPath = path.join(__dirname, 'PRACTICE_AREAS_COMPILATION.md');
    fs.writeFileSync(outputPath, markdown, 'utf8');

    console.log(`\n✅ Successfully compiled practice areas!`);
    console.log(`📄 Output saved to: ${outputPath}`);
    console.log(`\n📊 Statistics:`);
    console.log(`   - Total: ${practiceAreas.length}`);
    console.log(`   - Active: ${practiceAreas.filter(a => a.is_active).length}`);
    console.log(`   - Inactive: ${practiceAreas.filter(a => !a.is_active).length}`);

  } catch (error) {
    console.error('❌ Error compiling practice areas:', error.message);
    process.exit(1);
  }
}

// Run the script
compilePracticeAreas();
