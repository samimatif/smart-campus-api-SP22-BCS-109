# Smart Campus API fixes

## Bug 1: The API could not start
- File: `src/models/ServiceRequest.js`
- Why it happened: A missing comma joined the priority and status fields.
- Fix: Added the comma after priority so Node can load the schema.

## Bug 2: The admin check changed the user's role
- File: `src/middleware/auth.js`
- Why it happened: The condition assigned the admin role instead of checking it.
- Fix: Used strict equality so only admins pass the check.

## Bug 3: A student could read another student's request
- File: `src/routes/requests.js`
- Why it happened: The single-request route checked only whether the request existed.
- Fix: Reused the owner-or-admin check and return 403 for other users.

## Bug 4: Requests could skip steps
- File: `src/utils/workflow.js`
- Why it happened: The rule allowed any later status.
- Fix: Require the next status to be exactly one position ahead.

## Bug 5: Closed requests counted as unresolved
- File: `src/routes/requests.js`
- Why it happened: The query excluded only Resolved, so it still counted Closed.
- Fix: Count only Submitted, Assigned and In Progress requests.

## Bug 6: Responses included password hashes
- File: `src/models/User.js`
- Why it happened: Registration, login and profile responses included every user field.
- Fix: Remove the password when converting a user to JSON so login can still verify it.

## Bug 7: Invalid input exposed server details
- File: `src/middleware/errorHandler.js`
- Why it happened: The handler sent stack traces and treated invalid database IDs as server failures.
- Fix: Return 400 for invalid input and keep unexpected error details in the server log.

## Warning: Duplicate email index
- File: `src/models/User.js`
- Why it happened: The schema declared the same unique email index twice.
- Fix: Kept the unique setting on the email field and removed the extra index declaration.
