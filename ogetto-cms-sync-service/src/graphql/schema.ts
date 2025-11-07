/**
 * Unified GraphQL Schema for API Gateway
 * Combines Hygraph CMS content with Supabase data
 */

export const typeDefs = `
  # Scalars
  scalar DateTime
  scalar JSON

  # Practice Area Types
  type PracticeArea {
    id: ID!
    hygraphId: String!
    name: String!
    slug: String!
    description: String
    shortDescription: String
    icon: String
    featured: Boolean
    displayOrder: Int
    active: Boolean
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  # Team Member Types
  type TeamMember {
    id: ID!
    hygraphId: String!
    userId: String
    email: String!
    firstName: String!
    lastName: String!
    title: String
    bio: String
    profileImage: String
    practiceAreas: [PracticeArea!]
    active: Boolean
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  # Insight Types
  type Insight {
    id: ID!
    hygraphId: String!
    title: String!
    slug: String!
    excerpt: String
    content: String!
    featuredImage: String
    author: TeamMember
    practiceAreas: [PracticeArea!]
    tags: [String!]
    publishedAt: DateTime
    status: InsightStatus!
    viewCount: Int
    uniqueViews: Int
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  enum InsightStatus {
    DRAFT
    PUBLISHED
    ARCHIVED
  }

  # Resource Types
  type Resource {
    id: ID!
    hygraphId: String!
    title: String!
    slug: String!
    description: String
    resourceType: ResourceType!
    fileUrl: String
    downloadCount: Int
    practiceAreas: [PracticeArea!]
    accessLevel: AccessLevel!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  enum ResourceType {
    WHITEPAPER
    CASE_STUDY
    LEGAL_GUIDE
    FORM
    CHECKLIST
  }

  enum AccessLevel {
    PUBLIC
    REGISTERED
    PREMIUM
  }

  # Job Posting Types
  type JobPosting {
    id: ID!
    hygraphId: String!
    title: String!
    slug: String!
    description: String!
    requirements: String
    location: String!
    employmentType: EmploymentType!
    salaryRange: String
    practiceArea: PracticeArea
    applicationDeadline: DateTime
    status: JobStatus!
    applicationCount: Int
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  enum EmploymentType {
    FULL_TIME
    PART_TIME
    CONTRACT
    INTERNSHIP
  }

  enum JobStatus {
    ACTIVE
    PAUSED
    CLOSED
  }

  # Contact Message Types
  type ContactMessage {
    id: ID!
    firstName: String!
    lastName: String!
    email: String!
    phone: String
    company: String
    message: String!
    practiceArea: PracticeArea
    status: MessageStatus!
    assignedTo: TeamMember
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  enum MessageStatus {
    NEW
    IN_PROGRESS
    RESOLVED
    CLOSED
  }

  # Appointment Types
  type Appointment {
    id: ID!
    clientName: String!
    clientEmail: String!
    clientPhone: String
    practiceArea: PracticeArea
    teamMember: TeamMember
    preferredDate: String!
    preferredTime: String!
    message: String
    status: AppointmentStatus!
    confirmedAt: DateTime
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  enum AppointmentStatus {
    PENDING
    CONFIRMED
    CANCELLED
    COMPLETED
  }

  # Pagination Types
  type PageInfo {
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
    startCursor: String
    endCursor: String
    total: Int!
  }

  type PracticeAreaConnection {
    edges: [PracticeAreaEdge!]!
    pageInfo: PageInfo!
  }

  type PracticeAreaEdge {
    node: PracticeArea!
    cursor: String!
  }

  type InsightConnection {
    edges: [InsightEdge!]!
    pageInfo: PageInfo!
  }

  type InsightEdge {
    node: Insight!
    cursor: String!
  }

  type ResourceConnection {
    edges: [ResourceEdge!]!
    pageInfo: PageInfo!
  }

  type ResourceEdge {
    node: Resource!
    cursor: String!
  }

  type JobPostingConnection {
    edges: [JobPostingEdge!]!
    pageInfo: PageInfo!
  }

  type JobPostingEdge {
    node: JobPosting!
    cursor: String!
  }

  # Query Root
  type Query {
    # Practice Areas
    practiceArea(id: ID, slug: String): PracticeArea
    practiceAreas(
      first: Int
      after: String
      featured: Boolean
      active: Boolean
    ): PracticeAreaConnection!

    # Team Members
    teamMember(id: ID, email: String): TeamMember
    teamMembers(
      first: Int
      after: String
      featured: Boolean
      active: Boolean
      practiceAreaId: ID
    ): [TeamMember!]!

    # Insights
    insight(id: ID, slug: String): Insight
    insights(
      first: Int
      after: String
      status: InsightStatus
      practiceAreaId: ID
      authorId: ID
      tags: [String!]
    ): InsightConnection!

    # Resources
    resource(id: ID, slug: String): Resource
    resources(
      first: Int
      after: String
      resourceType: ResourceType
      accessLevel: AccessLevel
      practiceAreaId: ID
    ): ResourceConnection!

    # Job Postings
    jobPosting(id: ID, slug: String): JobPosting
    jobPostings(
      first: Int
      after: String
      status: JobStatus
      practiceAreaId: ID
      employmentType: EmploymentType
    ): JobPostingConnection!

    # Contact Messages (requires authentication)
    contactMessage(id: ID!): ContactMessage
    contactMessages(
      first: Int
      after: String
      status: MessageStatus
      practiceAreaId: ID
    ): [ContactMessage!]!

    # Appointments (requires authentication)
    appointment(id: ID!): Appointment
    appointments(
      first: Int
      after: String
      status: AppointmentStatus
      practiceAreaId: ID
      teamMemberId: ID
    ): [Appointment!]!

    # Health check
    health: HealthStatus!
  }

  type HealthStatus {
    status: String!
    timestamp: DateTime!
    services: JSON!
  }

  # Mutation Root
  type Mutation {
    # Contact form submission
    submitContactMessage(input: ContactMessageInput!): ContactMessageResult!

    # Appointment booking
    bookAppointment(input: AppointmentInput!): AppointmentResult!

    # Job application submission
    submitJobApplication(input: JobApplicationInput!): JobApplicationResult!

    # Resource download tracking
    trackResourceDownload(resourceId: ID!, email: String): ResourceDownloadResult!

    # Insight view tracking
    trackInsightView(insightId: ID!): InsightViewResult!
  }

  # Input Types
  input ContactMessageInput {
    firstName: String!
    lastName: String!
    email: String!
    phone: String
    company: String
    message: String!
    practiceAreaId: ID
  }

  input AppointmentInput {
    clientName: String!
    clientEmail: String!
    clientPhone: String
    practiceAreaId: ID
    teamMemberId: ID
    preferredDate: String!
    preferredTime: String!
    message: String
  }

  input JobApplicationInput {
    jobPostingId: ID!
    applicantName: String!
    applicantEmail: String!
    applicantPhone: String
    resumeUrl: String
    coverLetter: String
  }

  # Result Types
  type ContactMessageResult {
    success: Boolean!
    message: ContactMessage
    error: String
  }

  type AppointmentResult {
    success: Boolean!
    appointment: Appointment
    error: String
  }

  type JobApplicationResult {
    success: Boolean!
    applicationId: ID
    error: String
  }

  type ResourceDownloadResult {
    success: Boolean!
    downloadUrl: String
    error: String
  }

  type InsightViewResult {
    success: Boolean!
    viewCount: Int
    error: String
  }
`;
