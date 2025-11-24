# News System - Deployment Checklist

## Pre-Deployment

### Database Setup
- [ ] Run `NEWS_DATABASE_SETUP.sql` in Supabase SQL Editor
- [ ] Verify columns added: `view_count`, `is_featured`, `tags`
- [ ] Verify function created: `increment_view_count`
- [ ] Test database connection

### Assets
- [ ] Add hero image at `/public/assets/news-hero.jpg`
- [ ] Optimize image size (< 500KB recommended)
- [ ] Test image loads correctly

### Code Review
- [ ] All new files created (8 files)
- [ ] All modified files updated (5 files)
- [ ] No TypeScript/ESLint errors
- [ ] Tests pass

## Deployment

### Build & Deploy
- [ ] Run `npm run build` or `yarn build`
- [ ] No build errors
- [ ] Deploy to hosting (Firebase/Vercel/etc.)
- [ ] Verify deployment successful

### Post-Deployment Testing
- [ ] Visit `/news` - page loads
- [ ] Search works
- [ ] Category filter works
- [ ] Click article - detail page loads
- [ ] Share button works
- [ ] Mobile responsive
- [ ] Admin dashboard accessible
- [ ] Can create new article
- [ ] Can edit article
- [ ] Can delete article

## Content Creation

### First Articles
- [ ] Create 3-5 initial news articles
- [ ] Add featured images
- [ ] Set 1-2 as featured
- [ ] Publish articles
- [ ] Verify they appear on `/news`

## Documentation

- [ ] Review `NEWS_QUICK_START.md`
- [ ] Review `NEWS_SYSTEM_SUMMARY.md`
- [ ] Train admin users
- [ ] Document any custom changes

## Optional Cleanup

- [ ] Remove `BrochuresPage.jsx` (if not needed)
- [ ] Remove brochures test file
- [ ] Remove unused API methods
- [ ] Update any documentation references

## Go Live

- [ ] Announce news page to users
- [ ] Add link to homepage (optional)
- [ ] Monitor analytics
- [ ] Gather feedback

---

✅ **Ready for Production!**
