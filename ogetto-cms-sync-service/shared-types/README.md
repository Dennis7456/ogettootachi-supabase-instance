# @ogetto/cms-shared-types

Shared TypeScript types for the Ogetto CMS integration system. This package provides type definitions used by both the frontend application and the CMS sync service.

## Installation

### Local Development

For local development, you can link this package:

```bash
# In the shared-types directory
npm link

# In the frontend directory
cd ../../ogetto-otachi-frontend
npm link @ogetto/cms-shared-types

# In the sync service directory (if needed)
cd ../ogetto-cms-sync-service
npm link @ogetto/cms-shared-types
```

### Production

For production, you can publish this package to npm or use it as a local dependency:

```json
{
  "dependencies": {
    "@ogetto/cms-shared-types": "file:../ogetto-cms-sync-service/shared-types"
  }
}
```

## Usage

### In TypeScript/JavaScript

```typescript
import {
  PracticeArea,
  TeamMember,
  Insight,
  Resource,
  JobPosting,
  ContactMessageInput,
  AppointmentInput,
  JobApplicationInput,
  InsightStatus,
  ResourceType,
  AccessLevel
} from '@ogetto/cms-shared-types';

// Use the types
const practiceArea: PracticeArea = {
  id: '1',
  hygraphId: 'abc123',
  name: 'Corporate Law',
  slug: 'corporate-law',
  featured: true,
  displayOrder: 1,
  active: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

// Use enums
const status: InsightStatus = InsightStatus.PUBLISHED;
```

### Available Types

#### Entity Types
- `PracticeArea` - Practice area information
- `TeamMember` - Team member/attorney information
- `Insight` - Blog posts and articles
- `Resource` - Downloadable resources
- `JobPosting` - Job listings
- `ContactMessage` - Contact form submissions
- `Appointment` - Appointment bookings

#### Input Types
- `ContactMessageInput` - Contact form data
- `AppointmentInput` - Appointment booking data
- `JobApplicationInput` - Job application data

#### Result Types
- `ContactMessageResult` - Contact submission result
- `AppointmentResult` - Appointment booking result
- `JobApplicationResult` - Job application result
- `ResourceDownloadResult` - Resource download tracking result
- `InsightViewResult` - Insight view tracking result

#### Pagination Types
- `PageInfo` - Pagination metadata
- `Edge<T>` - Connection edge wrapper
- `Connection<T>` - Paginated connection
- `PracticeAreaConnection` - Paginated practice areas
- `InsightConnection` - Paginated insights
- `ResourceConnection` - Paginated resources
- `JobPostingConnection` - Paginated job postings

#### Enums
- `InsightStatus` - DRAFT, PUBLISHED, ARCHIVED
- `ResourceType` - WHITEPAPER, CASE_STUDY, LEGAL_GUIDE, FORM, CHECKLIST
- `AccessLevel` - PUBLIC, REGISTERED, PREMIUM
- `EmploymentType` - FULL_TIME, PART_TIME, CONTRACT, INTERNSHIP
- `JobStatus` - ACTIVE, PAUSED, CLOSED
- `MessageStatus` - NEW, IN_PROGRESS, RESOLVED, CLOSED
- `AppointmentStatus` - PENDING, CONFIRMED, CANCELLED, COMPLETED
- `EntityType` - practice_area, team_member, insight, resource, job_posting
- `SyncStatus` - synced, pending, conflict, error

#### Sync Types
- `ReferenceMapping` - Cross-system reference mapping
- `ConflictData` - Sync conflict information
- `ResolutionStrategy` - Conflict resolution strategy
- `ResolutionResult` - Conflict resolution result
- `SyncResult` - Sync operation result

#### Filter Types
- `PracticeAreaFilters` - Practice area query filters
- `TeamMemberFilters` - Team member query filters
- `InsightFilters` - Insight query filters
- `ResourceFilters` - Resource query filters
- `JobPostingFilters` - Job posting query filters
- `ContactMessageFilters` - Contact message query filters
- `AppointmentFilters` - Appointment query filters

## Building

```bash
npm run build
```

This will compile the TypeScript files to JavaScript and generate type declaration files in the `dist` directory.

## Development

To watch for changes and rebuild automatically:

```bash
npm run watch
```

## Publishing

Before publishing, ensure you've built the package:

```bash
npm run prepublishOnly
```

Then publish to npm (if configured):

```bash
npm publish
```

## Version History

- **1.0.0** - Initial release with core entity types, input types, and sync types

## License

MIT
