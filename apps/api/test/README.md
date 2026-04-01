# Batch Operations E2E Test Suite

This directory contains comprehensive end-to-end tests for the Batch Operations module of the Orion LMS API.

## Overview

The test suite provides comprehensive coverage of all batch-related operations including:

- **Authentication & Authorization** - Verifies proper access control and role-based permissions
- **CRUD Operations** - Tests create, read, update, and delete operations for batches
- **Enrollment Management** - Tests learner enrollment and management within batches
- **Input Validation** - Comprehensive validation and error handling tests
- **Statistics & Filtering** - Tests batch statistics calculations and filtering operations
- **Edge Cases** - Boundary conditions and performance testing

## Test Structure

### Test Files

```
test/
├── utils/
│   ├── global-setup.ts          # Global test environment setup
│   ├── global-teardown.ts       # Global test cleanup
│   ├── test-setup.ts           # Per-test setup and cleanup
│   └── test-helpers.ts         # Test utilities and factory functions
├── batches.e2e-spec.ts         # Main batch CRUD and auth tests
├── batch-enrollments.e2e-spec.ts # Enrollment management tests
├── batch-validation.e2e-spec.ts  # Input validation and error tests
├── batch-statistics.e2e-spec.ts  # Statistics and filtering tests
├── test-runner.ts              # Custom test runner with reporting
├── jest-e2e.json              # Jest E2E configuration
└── README.md                  # This documentation
```

### Configuration Files

- **`jest-e2e.json`** - Jest configuration for e2e tests
- **`test/utils/global-setup.ts`** - Database initialization and global setup
- **`test/utils/test-setup.ts`** - Database cleanup before each test

## Running Tests

### Prerequisites

Ensure you have the following environment variables set:

```bash
DATABASE_URL=postgresql://username:password@localhost:5432/orion_test
TEST_DATABASE_URL=postgresql://username:password@localhost:5432/orion_test  # Optional, falls back to DATABASE_URL
```

### Available Commands

#### Run All E2E Tests
```bash
npm run test:e2e
```

#### Run Only Batch Tests
```bash
npm run test:e2e -- --testPathPattern="batch"
```

#### Run Specific Test Suite
```bash
# Authentication and CRUD operations
npm run test:e2e -- --testPathPattern="batches.e2e-spec"

# Enrollment management
npm run test:e2e -- --testPathPattern="batch-enrollments.e2e-spec"

# Input validation
npm run test:e2e -- --testPathPattern="batch-validation.e2e-spec"

# Statistics and filtering
npm run test:e2e -- --testPathPattern="batch-statistics.e2e-spec"
```

#### Run Tests with Custom Test Runner (Recommended)
```bash
npm run test:batch-e2e
```

#### Watch Mode
```bash
npm run test:batch-e2e:watch
```

#### Coverage Report
```bash
npm run test:e2e -- --coverage
```

## Test Categories

### 1. Authentication & Authorization (`batches.e2e-spec.ts`)

**Covers:**
- JWT authentication requirements
- Admin role authorization
- Unauthorized access prevention
- Token validation

**Key Test Cases:**
```typescript
describe('Authentication & Authorization', () => {
  it('should require authentication for all batch endpoints')
  it('should require admin role for batch operations')
  it('should allow admin access to batch operations')
})
```

### 2. CRUD Operations (`batches.e2e-spec.ts`)

**Covers:**
- Batch creation with validation
- Listing batches with pagination
- Retrieving batch details
- Updating batch information
- Deleting batches with constraints

**Key Test Cases:**
```typescript
describe('Batch CRUD Operations', () => {
  it('should create a new batch successfully')
  it('should return paginated list of batches')
  it('should return batch details')
  it('should update batch successfully')
  it('should delete batch successfully when no active enrollments')
})
```

### 3. Enrollment Management (`batch-enrollments.e2e-spec.ts`)

**Covers:**
- Adding learners to batches
- Removing learners from batches
- Capacity limit enforcement
- Enrollment status management

**Key Test Cases:**
```typescript
describe('Batch Enrollments', () => {
  it('should add learners to batch successfully')
  it('should respect batch capacity limits')
  it('should remove learner from batch successfully')
  it('should handle concurrent enrollment requests gracefully')
})
```

### 4. Input Validation (`batch-validation.e2e-spec.ts`)

**Covers:**
- Field length validation
- Required field validation
- Data type validation
- Business rule validation
- Error response format consistency

**Key Test Cases:**
```typescript
describe('Input Validation', () => {
  it('should reject invalid batch name')
  it('should validate date range (end date must be after start date)')
  it('should validate course exists')
  it('should prevent duplicate batch names for same course')
})
```

### 5. Statistics & Filtering (`batch-statistics.e2e-spec.ts`)

**Covers:**
- Batch statistics calculations
- Status-based filtering
- Search functionality
- Pagination with filters
- Performance testing

**Key Test Cases:**
```typescript
describe('Batch Statistics & Filtering', () => {
  it('should calculate statistics correctly')
  it('should filter batches by status')
  it('should search batches by name')
  it('should combine multiple filters')
  it('should handle large number of batches efficiently')
})
```

## Test Utilities

### Test Data Factories

The test suite includes comprehensive factory functions for creating test data:

```typescript
// Create test users
const admin = await createTestAdmin()
const learner = await createTestUser()

// Create test courses
const course = await createTestCourse()

// Create test batches
const batch = await createTestBatch(courseId)

// Create test enrollments
const enrollment = await createTestEnrollment(userId, courseId, batchId)
```

### Authentication Helpers

```typescript
// Create authenticated admin with request helper
const { admin, token, request } = await createAuthenticatedAdmin()

// Use authenticated request
const response = await request.get('/batches')
```

### Response Validation Helpers

```typescript
// Validate batch response structure
expectValidBatchResponse(response.body)

// Validate paginated response structure
expectValidPaginatedResponse(response.body)
```

## Database Management

### Test Database Setup

Tests use a dedicated test database that is:

1. **Isolated** - Separate from development database
2. **Clean** - Database is truncated before each test
3. **Fast** - Uses in-memory database when possible
4. **Consistent** - Same schema as production

### Cleanup Strategy

- **Global Setup**: Initialize database connection and schema
- **Test Setup**: Truncate all tables before each test
- **Global Teardown**: Close database connections

## Performance Considerations

### Test Execution

- **Sequential Execution**: Tests run sequentially to avoid database conflicts (`maxWorkers: 1`)
- **Timeout Management**: 30-second timeout for complex operations
- **Memory Management**: Proper cleanup to prevent memory leaks

### Optimization Tips

1. **Parallel Safe Tests**: Design tests to be independent
2. **Minimal Data**: Create only necessary test data
3. **Efficient Cleanup**: Use truncate instead of delete operations
4. **Connection Pooling**: Reuse database connections

## Custom Test Runner

The included test runner (`test-runner.ts`) provides:

- **Sequential Execution**: Runs test suites in order
- **Comprehensive Reporting**: Detailed pass/fail statistics
- **JSON Reports**: Machine-readable test results
- **Duration Tracking**: Performance metrics

### Usage

```bash
# Run with custom runner
npm run test:batch-e2e

# Output includes:
# - Real-time progress
# - Comprehensive summary
# - JSON report generation
# - Exit codes for CI/CD
```

## Continuous Integration

### CI/CD Integration

```yaml
# Example GitHub Actions workflow
- name: Run E2E Tests
  run: |
    npm run test:batch-e2e
  env:
    DATABASE_URL: ${{ secrets.TEST_DATABASE_URL }}
```

### Docker Support

```dockerfile
# Run tests in Docker
RUN npm run test:batch-e2e
```

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   ```bash
   # Check DATABASE_URL environment variable
   echo $DATABASE_URL
   
   # Verify database is running and accessible
   psql $DATABASE_URL -c "SELECT 1"
   ```

2. **Test Timeout Issues**
   ```typescript
   // Increase timeout for specific tests
   it('should handle large operations', async () => {
     // test code
   }, 60000) // 60 second timeout
   ```

3. **Memory Leaks**
   ```bash
   # Run with memory debugging
   node --inspect --max-old-space-size=4096 node_modules/.bin/jest --config ./test/jest-e2e.json
   ```

4. **Port Conflicts**
   ```bash
   # Check for processes using test ports
   lsof -i :3001  # API port
   ```

### Debug Mode

```bash
# Run with debug output
DEBUG=* npm run test:batch-e2e

# Run specific test in debug mode
npm run test:debug -- --testPathPattern="batches.e2e-spec"
```

## Contributing

### Adding New Tests

1. **Follow Naming Convention**: `batch-[feature].e2e-spec.ts`
2. **Use Test Helpers**: Leverage existing factory functions
3. **Clean Setup/Teardown**: Ensure proper cleanup
4. **Document Test Cases**: Clear descriptions and comments

### Test Organization

```typescript
describe('Feature Category', () => {
  describe('Specific Functionality', () => {
    it('should do something specific', () => {
      // Test implementation
    })
  })
})
```

### Best Practices

1. **Descriptive Test Names**: Clear and specific test descriptions
2. **Independent Tests**: Each test should be able to run in isolation
3. **Appropriate Assertions**: Use specific matchers
4. **Error Testing**: Test both success and failure cases
5. **Performance Awareness**: Consider test execution time

## Test Coverage Goals

- **Line Coverage**: > 90%
- **Branch Coverage**: > 85%
- **Function Coverage**: > 95%
- **Statement Coverage**: > 90%

## Reporting

### Test Reports

- **Console Output**: Real-time test progress
- **JSON Reports**: `test-results/batch-e2e-report.json`
- **Coverage Reports**: `coverage/` directory
- **Performance Metrics**: Execution time tracking

### Integration with Monitoring

Test results can be integrated with monitoring systems for:
- Test success/failure tracking
- Performance regression detection
- Coverage trend analysis

---

For questions or issues with the test suite, please refer to the main project documentation or create an issue in the project repository.