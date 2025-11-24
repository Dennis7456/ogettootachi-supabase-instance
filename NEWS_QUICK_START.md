# News System - Quick Start Guide

## 🚀 Getting Started

Your resources page has been successfully converted to a news system! Follow these steps to get it up and running.

---

## Step 1: Database Setup

### Run the SQL Script

1. Open your Supabase project dashboard
2. Go to **SQL Editor**
3. Open the file `NEWS_DATABASE_SETUP.sql`
4. Copy and paste the entire script
5. Click **Run** to execute

This will:
- Add necessary columns (`view_count`, `is_featured`, `tags`)
- Create indexes for better performance
- Set up the `increment_view_count` function
- Create helper functions and views
- Configure Row Level Security policies

---

## Step 2: Add Hero Image

Place a news-related hero image at:
```
ogetto-otachi-frontend/public/assets/news-hero.jpg
```

**Recommended specs:**
- Dimensions: 1920x1080px or similar
- Format: JPG or PNG
- Theme: Professional, law-related, or office setting

---

## Step 3: Create Your First News Article

### Via Admin Dashboard:

1. **Login** to admin dashboard at `/admin`

2. **Navigate to News**:
   - Click "News" in the sidebar

3. **Create Article**:
   - Click "New Article" button
   - Fill in the form:
     - **Title**: Your news headline
     - **Excerpt**: Short summary (1-2 sentences)
     - **Content**: Full article in Markdown format
     - **Category**: Automatically set to "Firm News"
     - **Featured Image**: Upload an image (optional)
     - **Tags**: Add relevant tags (optional)
     - **Featured**: Check to display in featured section
     - **Status**: Set to "Published" to make it live

4. **Save**: Click "Save" or "Publish"

---

## Step 4: Test the News Page

1. **Visit** `/news` on your website
2. **Verify**:
   - News articles display correctly
   - Search works
   - Category filters work (if you have multiple categories)
   - Featured news appears at the top
   - Clicking an article opens the detail view

3. **Test Article View**:
   - Click on a news article
   - Verify content displays correctly
   - Test the share button
   - Check that "Back to News" works

---

## Markdown Formatting Guide

When writing news content, use Markdown syntax:

```markdown
# Main Heading

## Subheading

### Smaller Heading

**Bold text** or __bold text__

*Italic text* or _italic text_

[Link text](https://example.com)

- Bullet point 1
- Bullet point 2
- Bullet point 3

1. Numbered item 1
2. Numbered item 2
3. Numbered item 3

> This is a blockquote

`inline code`

\`\`\`
Code block
\`\`\`
```

---

## Sample News Article

Here's a template you can use:

**Title**: Firm Celebrates 10 Years of Legal Excellence

**Excerpt**: Ogetto, Otachi & Co. Advocates marks a decade of providing exceptional legal services to clients across Kenya.

**Content**:
```markdown
# A Decade of Excellence

We are proud to announce that Ogetto, Otachi & Co. Advocates has reached its 10-year anniversary, marking a decade of legal excellence and unwavering commitment to our clients.

## Our Journey

Since our founding in [year], we have grown from a small practice to one of Kenya's leading law firms, specializing in constitutional law, commercial litigation, and corporate advisory services.

### Key Milestones

- **2014**: Firm established with 3 partners
- **2017**: Expanded to 15 legal professionals
- **2020**: Opened second office in [location]
- **2024**: Celebrating 10 years with 30+ team members

## Looking Forward

As we celebrate this milestone, we remain committed to:

- Providing exceptional legal services
- Upholding the highest ethical standards
- Supporting our community through pro bono work
- Mentoring the next generation of legal professionals

Thank you to our clients, partners, and team members who have made this journey possible.

---

*For more information about our services, please [contact us](/contact).*
```

**Tags**: milestone, anniversary, firm news

**Featured**: ✓ Yes

**Status**: Published

---

## Tips for Great News Articles

### Content:
- ✅ Keep titles clear and compelling
- ✅ Write concise excerpts (under 160 characters)
- ✅ Use proper headings for structure
- ✅ Include relevant links
- ✅ Add images when possible
- ✅ Proofread before publishing

### SEO:
- ✅ Use descriptive titles
- ✅ Include relevant keywords naturally
- ✅ Add alt text to images
- ✅ Use proper heading hierarchy (H1, H2, H3)

### Engagement:
- ✅ Mark important news as "Featured"
- ✅ Use tags for better organization
- ✅ Update old articles when relevant
- ✅ Respond to feedback

---

## News Categories

The system currently uses "Firm News" as the main category. You can expand this by:

1. Creating articles with different categories:
   - "Firm News" - Company updates
   - "Legal Updates" - Law changes
   - "Events" - Upcoming events
   - "Awards" - Achievements
   - "Community" - CSR activities

2. The category filter will automatically appear when you have multiple categories

---

## Troubleshooting

### News page shows "No news available"
- **Check**: Do you have published articles with category "Firm News"?
- **Solution**: Create at least one article and set status to "Published"

### Article doesn't appear
- **Check**: Is the status set to "Published"?
- **Check**: Is the category set to "Firm News"?
- **Solution**: Edit the article and verify these settings

### Images not displaying
- **Check**: Is the image URL correct?
- **Check**: Is the image accessible (not behind authentication)?
- **Solution**: Re-upload the image or use a public URL

### View count not incrementing
- **Check**: Did you run the database setup script?
- **Solution**: Run `NEWS_DATABASE_SETUP.sql` in Supabase SQL Editor

### Share button not working
- **Check**: Is the site running on HTTPS?
- **Note**: Native share API requires HTTPS
- **Fallback**: The system will copy the URL to clipboard if share API is unavailable

---

## Admin Features

### Search
- Search by title, excerpt, or content
- Real-time filtering as you type

### Status Management
- **Draft**: Work in progress, not visible to public
- **Published**: Live and visible to everyone
- **Archived**: Hidden but preserved

### Featured Flag
- Mark up to 3 articles as featured
- Featured articles appear in a special section at the top

### Bulk Actions
- Select multiple articles
- Delete in bulk (use with caution)

---

## Public Features

### Search & Filter
- Search by keywords
- Filter by category
- Real-time results

### Featured News
- Top 3 featured articles displayed prominently
- Larger cards with images

### Recent News
- All other articles in grid layout
- Sorted by publication date (newest first)

### Article View
- Full article with formatting
- Reading time estimate
- Share functionality
- Author and date information
- Related tags

---

## Next Steps

1. ✅ Run database setup script
2. ✅ Add hero image
3. ✅ Create first news article
4. ✅ Test the news page
5. ⬜ Create more articles
6. ⬜ Add featured images to articles
7. ⬜ Promote news page to users
8. ⬜ Monitor analytics

---

## Support

For issues or questions:
1. Check the `RESOURCES_TO_NEWS_CONVERSION_COMPLETE.md` for detailed documentation
2. Review the test file at `src/components/__tests__/NewsPage.test.jsx`
3. Check browser console for errors
4. Verify database setup is complete

---

## File Locations

**Frontend Components:**
- News Page: `src/components/NewsPage.jsx`
- Article View: `src/components/NewsArticleView.jsx`
- Admin Interface: `src/components/AdminNewsManagement/NewsManagement.jsx`

**API & Hooks:**
- API Methods: `src/utils/api.js` (search for "News API methods")
- React Query Hooks: `src/hooks/useApiQueries.js` (search for "News Queries")

**Database:**
- Setup Script: `NEWS_DATABASE_SETUP.sql`

**Documentation:**
- Complete Guide: `RESOURCES_TO_NEWS_CONVERSION_COMPLETE.md`
- Analysis: `RESOURCES_TO_NEWS_ANALYSIS.md`

---

*Your news system is ready to go! Start creating content and keep your clients informed.* 🎉
