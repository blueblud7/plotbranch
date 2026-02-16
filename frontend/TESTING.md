# PlotBranch Frontend Testing Guide

This document describes how to run tests for the PlotBranch frontend.

## Setup

### 1. Install Dependencies

```bash
npm install
```

The project includes the following testing libraries:
- **jest**: Testing framework
- **@testing-library/react**: React component testing utilities
- **@testing-library/jest-dom**: DOM matchers

## Running Tests

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

Watch mode automatically re-runs tests when files change. Great for development.

### Run with Coverage Report
```bash
npm run test:coverage
```

Generates a coverage report showing which parts of the code are tested.

### Run Specific Test File
```bash
npm test -- api-client.test.ts
```

### Run Tests Matching Pattern
```bash
npm test -- --testNamePattern="API Client"
```

## Test Structure

Tests are located in the `__tests__` directory and organized by feature:

- `__tests__/api-client.test.ts`: API client methods and configuration
- `__tests__/components/`: Component rendering and interaction tests (to be added)
- `__tests__/stores/`: State management store tests (to be added)

## Test Fixtures and Utilities

### Mock Setup (jest.setup.js)
- localStorage mock
- window.matchMedia mock
- DOM testing library setup

### Jest Configuration (jest.config.js)
- Next.js integration
- TypeScript support
- Module path aliases (@/*)
- Coverage configuration

## Writing Tests

### Basic Component Test Example

```typescript
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MyComponent from '@/components/MyComponent'

describe('MyComponent', () => {
  it('should render with text', () => {
    render(<MyComponent />)

    expect(screen.getByText('Expected Text')).toBeInTheDocument()
  })

  it('should handle click events', async () => {
    const handleClick = jest.fn()
    render(<MyComponent onClick={handleClick} />)

    await userEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalled()
  })
})
```

### API Mocking Example

```typescript
import { aiApi } from '@/lib/api-client'

jest.mock('@/lib/api-client', () => ({
  aiApi: {
    checkConsistency: jest.fn().mockResolvedValue({
      data: { checks: [] }
    })
  }
}))

describe('AI Service', () => {
  it('should call consistency check API', async () => {
    // Test implementation
  })
})
```

## Debugging Tests

### Run Single Test
```bash
npm test -- --testNamePattern="test name"
```

### Verbose Output
```bash
npm test -- --verbose
```

### Debug in Node
```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

Then open `chrome://inspect` in Chrome DevTools.

## Best Practices

1. **Test User Behavior**: Write tests that simulate what users do, not implementation details
2. **Use Semantic Queries**: Prefer `getByRole`, `getByLabelText` over `getByTestId`
3. **Test Accessibility**: Use accessible queries which also improve a11y
4. **Mock External APIs**: Mock API calls in tests
5. **Keep Tests Focused**: Each test should test one thing
6. **Use Descriptive Names**: Test names should clearly describe what's being tested

## Continuous Integration

Before pushing to main, ensure all tests pass:

```bash
npm run type-check
npm run lint
npm test
```

## Known Limitations

- Component tests not yet implemented
- Store tests not yet implemented
- E2E tests not yet implemented (Phase 3)
- API integration tests require backend mocking

## Next Steps

- Add component tests for Editor, AISidebar, BranchPanel
- Add store tests for authStore
- Add E2E tests with Cypress/Playwright
- Add visual regression tests
- Add performance tests for large editor content

## Troubleshooting

### Module not found errors
Ensure the path aliases are configured correctly in:
- `jest.config.js`
- `tsconfig.json`

### React component errors
Make sure you're importing React in TypeScript component tests:
```typescript
import React from 'react'
```

### localStorage is not defined
The jest.setup.js file should mock localStorage. Check it's included in jest.config.js:
```javascript
setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
```

## Resources

- [Jest Documentation](https://jestjs.io/)
- [React Testing Library](https://testing-library.com/react)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)
