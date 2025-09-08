# Legal Resources Documents Bucket Setup

This guide will help you set up the `legal-resources-documents` storage bucket for your law firm website's legal resources section.

## 🎯 What This Does

- Creates a dedicated storage bucket for legal resource documents
- Sets up proper permissions for file uploads, downloads, and management
- Configures file size limits and allowed file types
- Enables public access for document viewing

## 📋 Prerequisites

- Supabase project created
- Access to Supabase Dashboard
- Admin access to run SQL commands

## 🚀 Quick Setup

### Method 1: Using SQL Script (Recommended)

1. **Go to your Supabase Dashboard**
2. **Navigate to SQL Editor** (in the left sidebar)
3. **Copy and paste the contents of `create-legal-resources-bucket.sql`**
4. **Click "Run" to execute the script**

### Method 2: Using Dashboard

1. **Go to Storage** in your Supabase Dashboard
2. **Click "New Bucket"**
3. **Configure the bucket:**
   - **Name:** `legal-resources-documents`
   - **Public:** ✅ **Yes**
   - **File size limit:** `10MB`
   - **Allowed MIME types:** 
     ```
     application/pdf,
     application/msword,
     application/vnd.openxmlformats-officedocument.wordprocessingml.document,
     application/vnd.ms-excel,
     application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,
     application/vnd.ms-powerpoint,
     application/vnd.openxmlformats-officedocument.presentationml.presentation,
     text/plain,
     application/rtf
     ```
4. **Click "Create Bucket"**

## 🔐 Storage Policies

The SQL script automatically creates these policies:

- **Upload:** Authenticated users can upload documents
- **Public Read:** Anyone can view/download documents
- **Update:** Authenticated users can update documents
- **Delete:** Authenticated users can delete documents

## ✅ Verification

After running the setup, verify everything works:

### 1. Check Bucket Creation
```sql
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets 
WHERE name = 'legal-resources-documents';
```

### 2. Check Policies
```sql
SELECT policyname, permissive, roles, cmd
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%legal%';
```

### 3. Test File Upload
- Go to your legal resources section
- Try uploading a PDF or Word document
- Check that the file appears in the documents list

## 🎯 Expected Results

After successful setup:

1. **Bucket exists:** `legal-resources-documents` bucket is created
2. **Policies active:** 5 storage policies are configured
3. **File uploads work:** No more 502 errors
4. **Documents visible:** Files appear in your legal resources dashboard

## 🔧 Troubleshooting

### Issue: 502 Bad Gateway Error
**Solution:** The bucket doesn't exist. Run the SQL script to create it.

### Issue: Permission Denied
**Solution:** Check that the storage policies were created correctly.

### Issue: File Type Not Allowed
**Solution:** Verify the allowed MIME types include your file type.

### Issue: File Too Large
**Solution:** Check the file size limit (default: 10MB).

## 📁 File Types Supported

- **PDF:** `.pdf`
- **Word:** `.doc`, `.docx`
- **Excel:** `.xls`, `.xlsx`
- **PowerPoint:** `.ppt`, `.pptx`
- **Text:** `.txt`
- **Rich Text:** `.rtf`

## 🎉 Success!

Once the bucket is set up, your legal resources section will be fully functional with:
- ✅ File uploads
- ✅ Document management
- ✅ Public access
- ✅ Proper permissions
- ✅ File type validation
- ✅ Size limits

The 502 Bad Gateway error should be completely resolved!
