# Manual Migration Guide: Moving Legal Resources to New System

## 🎯 **Current Situation**

You have legal resource documents in **two different storage buckets**:

1. **Old system**: `blog-documents` bucket
   - File: `1757290973458-lyrd696ank.pdf` (Corporate Law document)
   - URL: `https://szbjuskqrfthmjehknly.supabase.co/storage/v1/object/public/blog-documents/1757290973458-lyrd696ank.pdf`

2. **New system**: `legal-resources-documents` bucket  
   - File: `1757297186292-ko6iw2min7.pdf`
   - URL: `https://szbjuskqrfthmjehknly.supabase.co/storage/v1/object/public/legal-resources-documents/1757297186292-ko6iw2min7.pdf`

## 🚀 **Migration Steps**

### **Step 1: Create the New Table (if not done)**

Run `create-legal-resources-table.sql` in Supabase SQL Editor to create the `legal_resources` table.

### **Step 2: Migrate Files Between Buckets**

#### **Option A: Manual Migration (Recommended)**

1. **Go to Supabase Dashboard** → Storage
2. **Navigate to `blog-documents` bucket**
3. **Find the file**: `1757290973458-lyrd696ank.pdf`
4. **Download the file** to your local machine
5. **Navigate to `legal-resources-documents` bucket**
6. **Upload the file** to the new bucket
7. **Note the new URL** (it will be different)

#### **Option B: Using Supabase CLI**

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to your project
supabase login

# Link to your project
supabase link --project-ref szbjuskqrfthmjehknly

# Copy file between buckets (if CLI supports it)
# Note: This might require custom script
```

### **Step 3: Update Database Records**

After moving the file, update the database record with the new URL:

```sql
-- Update the file URL to point to the new bucket
UPDATE blog_post_files 
SET file_url = 'https://szbjuskqrfthmjehknly.supabase.co/storage/v1/object/public/legal-resources-documents/NEW_FILENAME.pdf'
WHERE file_url = 'https://szbjuskqrfthmjehknly.supabase.co/storage/v1/object/public/blog-documents/1757290973458-lyrd696ank.pdf';
```

### **Step 4: Migrate to New Table**

Run the migration script to move records from `blog_post_files` to `legal_resources`:

```sql
-- Run migrate-legal-resources-to-new-table.sql
-- This will copy records to the new table
```

### **Step 5: Verify Migration**

Check that everything is working:

```sql
-- Check legal_resources table
SELECT * FROM legal_resources ORDER BY created_at DESC;

-- Check that no legal resources are in blog_post_files
SELECT * FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%';
```

### **Step 6: Clean Up Old Records**

After confirming everything works:

```sql
-- Delete old legal resource records from blog_post_files
DELETE FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND (blog_post_id IS NULL OR blog_post_id = '');
```

## 🔍 **Verification Checklist**

- [ ] `legal_resources` table exists
- [ ] File moved from `blog-documents` to `legal-resources-documents` bucket
- [ ] Database record updated with new URL
- [ ] Record migrated to `legal_resources` table
- [ ] Frontend shows documents correctly
- [ ] No legal resources in `blog_post_files` table
- [ ] Old file deleted from `blog-documents` bucket

## 🎯 **Expected Result**

After migration, you should have:

- ✅ **All legal resources** in `legal_resources` table
- ✅ **All files** in `legal-resources-documents` bucket
- ✅ **Clean separation** between blog documents and legal resources
- ✅ **Working frontend** with proper document display

## 🚨 **Important Notes**

1. **Backup First**: Always backup your database before making changes
2. **Test Thoroughly**: Verify the frontend works after migration
3. **Keep Old Files**: Don't delete the old file until you're sure everything works
4. **Update URLs**: Make sure all database records point to the correct bucket

## 🆘 **If Something Goes Wrong**

1. **Revert Database**: Restore from backup
2. **Check URLs**: Ensure all file URLs are correct
3. **Verify Buckets**: Make sure files exist in the right buckets
4. **Test Frontend**: Check that documents display correctly

The goal is to have all legal resources in the new dedicated system! 🎉
