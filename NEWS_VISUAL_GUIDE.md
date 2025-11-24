# News System - Visual Guide

## 📱 User Interface Overview

---

## Public News Page (`/news`)

```
┌─────────────────────────────────────────────────────────────┐
│                     NAVIGATION BAR                          │
│  [Logo]  Home  About  Practice  Team  Insights  News  Contact│
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                                                             │
│                    [Hero Background Image]                  │
│                                                             │
│                    News & Updates                           │
│                                                             │
│     Stay informed with the latest news, achievements,       │
│          and updates from Ogetto, Otachi & Co.             │
│                                                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  🔍 [Search news...]        [All News] [Category 1] [...]   │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     Featured News                           │
│                                                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │  [Image] │  │  [Image] │  │  [Image] │                 │
│  │          │  │          │  │          │                 │
│  │  Title   │  │  Title   │  │  Title   │                 │
│  │  Excerpt │  │  Excerpt │  │  Excerpt │                 │
│  │  📅 Date │  │  📅 Date │  │  📅 Date │                 │
│  └──────────┘  └──────────┘  └──────────┘                 │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     Recent News                             │
│                                                             │
│  ┌────────┐  ┌────────┐  ┌────────┐                       │
│  │[Image] │  │[Image] │  │[Image] │                       │
│  │Title   │  │Title   │  │Title   │                       │
│  │Excerpt │  │Excerpt │  │Excerpt │                       │
│  │📅 Date │  │📅 Date │  │📅 Date │                       │
│  │→ Read  │  │→ Read  │  │→ Read  │                       │
│  └────────┘  └────────┘  └────────┘                       │
│                                                             │
│  ┌────────┐  ┌────────┐  ┌────────┐                       │
│  │[Image] │  │[Image] │  │[Image] │                       │
│  │Title   │  │Title   │  │Title   │                       │
│  │Excerpt │  │Excerpt │  │Excerpt │                       │
│  │📅 Date │  │📅 Date │  │📅 Date │                       │
│  │→ Read  │  │→ Read  │  │→ Read  │                       │
│  └────────┘  └────────┘  └────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

---

## Article Detail Page (`/news/:id`)

```
┌─────────────────────────────────────────────────────────────┐
│                     NAVIGATION BAR                          │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ← Back to News                                             │
│                                                             │
│                [Featured Image Background]                  │
│                                                             │
│                  [Firm News]                                │
│                                                             │
│              Article Title Goes Here                        │
│                                                             │
│     This is the excerpt or summary of the article           │
│                                                             │
│  👤 Author Name  📅 January 15, 2024  ⏱️ 5 min read  🔗 Share│
│                                                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │                                                       │ │
│  │  # Main Heading                                       │ │
│  │                                                       │ │
│  │  This is the main content of the article. It can     │ │
│  │  include multiple paragraphs, headings, lists, and   │ │
│  │  other formatted content.                            │ │
│  │                                                       │ │
│  │  ## Subheading                                        │ │
│  │                                                       │ │
│  │  More content here with **bold** and *italic* text.  │ │
│  │                                                       │ │
│  │  - Bullet point 1                                     │ │
│  │  - Bullet point 2                                     │ │
│  │  - Bullet point 3                                     │ │
│  │                                                       │ │
│  │  > This is a blockquote                               │ │
│  │                                                       │ │
│  │  [Link to more information](#)                        │ │
│  │                                                       │ │
│  │  ─────────────────────────────────────────────────    │ │
│  │                                                       │ │
│  │  🏷️ Tags: milestone  anniversary  firm-news          │ │
│  │                                                       │ │
│  │  Last updated: January 16, 2024, 10:30 AM            │ │
│  │                                                       │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│              [← Back to All News]                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Admin News Management (`/admin` → News)

```
┌─────────────────────────────────────────────────────────────┐
│  ADMIN DASHBOARD                                            │
│                                                             │
│  ┌──────────┐                                              │
│  │ Dashboard│                                              │
│  │ Messages │                                              │
│  │ Appoint. │                                              │
│  │ Blog     │                                              │
│  │►News     │◄─ Active                                     │
│  │ Practice │                                              │
│  │ Careers  │                                              │
│  │ Analytics│                                              │
│  │ Users    │                                              │
│  │ Settings │                                              │
│  └──────────┘                                              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  News Management                                            │
│  Create and manage firm news articles                       │
│                                                             │
│  [+ New Article]  [🔄 Refresh]                              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  🔍 [Search news articles...]                               │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  Article              Status    Featured  Date      Actions │
│  ─────────────────────────────────────────────────────────  │
│  📰 Firm Celebrates   ✓ Pub     ✓        Jan 15    👁️ ✏️ 🗑️  │
│     10 Years...                                             │
│                                                             │
│  📰 New Partner       ✓ Pub     ✗        Jan 10    👁️ ✏️ 🗑️  │
│     Joins Team                                              │
│                                                             │
│  📰 Landmark Victory  📝 Draft   ✓        Jan 8     👁️ ✏️ 🗑️  │
│     in Case                                                 │
│                                                             │
│  📰 Community         ✓ Pub     ✗        Jan 5     👁️ ✏️ 🗑️  │
│     Outreach Event                                          │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  Showing 4 of 4 news articles                               │
└─────────────────────────────────────────────────────────────┘
```

---

## Create/Edit Article Modal

```
┌─────────────────────────────────────────────────────────────┐
│  Create News Article                                    [✕] │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  Title *                                                    │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ Enter article title...                                │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  Excerpt *                                                  │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ Short summary (1-2 sentences)...                      │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  Content * (Markdown)                                       │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ # Main Heading                                        │ │
│  │                                                       │ │
│  │ Write your article content here...                   │ │
│  │                                                       │ │
│  │                                                       │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  Category                                                   │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ Firm News                          ▼                  │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  Featured Image                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ [📁 Upload Image]                                     │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  Tags (comma-separated)                                     │
│  ┌───────────────────────────────────────────────────────┐ │
│  │ milestone, anniversary, firm-news                     │ │
│  └───────────────────────────────────────────────────────┘ │
│                                                             │
│  ☐ Mark as Featured                                        │
│                                                             │
│  Status                                                     │
│  ○ Draft    ● Published    ○ Archived                      │
│                                                             │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│              [Cancel]  [Save Draft]  [Publish]             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Mobile View (News Page)

```
┌─────────────────────┐
│  ☰  [Logo]  🔔      │
└─────────────────────┘

┌─────────────────────┐
│                     │
│   [Hero Image]      │
│                     │
│   News & Updates    │
│                     │
│   Stay informed...  │
│                     │
└─────────────────────┘

┌─────────────────────┐
│ 🔍 [Search...]      │
│                     │
│ [All] [Cat1] [Cat2] │
└─────────────────────┘

┌─────────────────────┐
│  Featured News      │
│                     │
│  ┌───────────────┐  │
│  │   [Image]     │  │
│  │   Title       │  │
│  │   Excerpt     │  │
│  │   📅 Date     │  │
│  └───────────────┘  │
│                     │
│  ┌───────────────┐  │
│  │   [Image]     │  │
│  │   Title       │  │
│  │   Excerpt     │  │
│  │   📅 Date     │  │
│  └───────────────┘  │
└─────────────────────┘

┌─────────────────────┐
│  Recent News        │
│                     │
│  ┌───────────────┐  │
│  │   [Image]     │  │
│  │   Title       │  │
│  │   Excerpt     │  │
│  │   → Read More │  │
│  └───────────────┘  │
│                     │
│  ┌───────────────┐  │
│  │   [Image]     │  │
│  │   Title       │  │
│  │   Excerpt     │  │
│  │   → Read More │  │
│  └───────────────┘  │
└─────────────────────┘
```

---

## Color Scheme

```
Primary Colors:
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│Primary │ │  Gold  │ │Charcoal│ │  Navy  │
│#1E40AF │ │#F59E0B │ │#1F2937 │ │#1E3A8A │
└────────┘ └────────┘ └────────┘ └────────┘

Background Colors:
┌────────┐ ┌────────┐ ┌────────┐
│  White │ │Gray-50 │ │Gray-100│
│#FFFFFF │ │#F9FAFB │ │#F3F4F6 │
└────────┘ └────────┘ └────────┘

Text Colors:
┌────────┐ ┌────────┐ ┌────────┐
│Gray-900│ │Gray-600│ │Gray-400│
│#111827 │ │#4B5563 │ │#9CA3AF │
└────────┘ └────────┘ └────────┘
```

---

## Icons Used

```
📰 - News article
📅 - Calendar/Date
👤 - User/Author
⏱️ - Clock/Reading time
🔗 - Share link
🏷️ - Tags
🔍 - Search
✏️ - Edit
🗑️ - Delete
👁️ - View/Preview
✓ - Published/Featured
✗ - Not featured
📝 - Draft
🔄 - Refresh
+ - Add new
← - Back navigation
→ - Read more
```

---

## Responsive Breakpoints

```
Mobile:     < 768px   (1 column)
Tablet:     768-1024px (2 columns)
Desktop:    > 1024px   (3 columns)
```

---

## Animation Effects

```
Page Load:
- Fade in + slide up (0.8s)
- Staggered card animations (0.1s delay each)

Hover Effects:
- Card lift (y: -5px)
- Shadow increase
- Image scale (1.05x)
- Color transitions (0.2s)

Loading:
- Rotating spinner
- Skeleton screens (optional)

Transitions:
- Smooth page transitions
- Modal fade in/out
```

---

## Typography

```
Headings:
H1: 3-4rem (48-64px) - Serif, Bold
H2: 2rem (32px) - Serif, Bold
H3: 1.5rem (24px) - Serif, Bold

Body:
Regular: 1rem (16px) - Sans-serif
Small: 0.875rem (14px) - Sans-serif
Tiny: 0.75rem (12px) - Sans-serif

Line Height:
Headings: 1.2
Body: 1.6
```

---

## Spacing System

```
xs:  0.25rem (4px)
sm:  0.5rem  (8px)
md:  1rem    (16px)
lg:  1.5rem  (24px)
xl:  2rem    (32px)
2xl: 3rem    (48px)
3xl: 4rem    (64px)
```

---

*This visual guide provides a reference for the news system's user interface and design elements.*
