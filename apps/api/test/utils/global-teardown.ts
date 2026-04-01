export default async () => {
  console.log('Starting global test teardown...')
  
  // Close the global test database connection
  if (global.testDataSource) {
    await global.testDataSource.destroy()
    console.log('Test database connection closed')
  }
  
  console.log('Global test teardown completed')
}