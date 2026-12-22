# Contributing to OpenAPI Admin

We welcome contributions to OpenAPI Admin! This guide will help you get started with contributing to the project.

## 🛠️ Development Setup

1. **Fork the repository** on GitHub
2. **Clone your fork**
   ```bash
   git clone https://github.com/your-username/openapi-rest-admin.git
   cd openapi-rest-admin
   ```

3. **Install dependencies**
   ```bash
   pnpm install
   ```

4. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

5. **Start the development server**
   ```bash
   pnpm run dev
   ```

## 🔧 Development Workflow

### Making Changes

1. **Make your changes** following the existing code style
2. **Test your changes**
   ```bash
   pnpm exec playwright install --only-shell chromium
   pnpm verify
   ```

### Code Style

- **TypeScript**: Use strict typing throughout
- **React**: Follow React 19 best practices
- **Conventional Commits**: Use conventional commit messages

### Testing

- Write tests for new features using Vitest
- Run unit tests with `pnpm test` and end-to-end tests with `pnpm build && pnpm test:e2e`
- Ensure all existing tests still pass
- When a test says that the admin reads an API's document differently than the matrix, fix what got worse. If the change is intended, accept it with `pnpm matrix <id>`, commit the files, and say why in the pull request
- See which bugs the tests would miss with `MUTATE_UNIT=site pnpm exec stryker run --mutate '<files>'`. The whole repository is tested this way every week

## 📝 Pull Request Guidelines

1. **Provide a clear description** of what your PR does
2. **Include screenshots** for UI changes
3. **Reference any related issues** using GitHub keywords (fixes #123)
4. **Keep changes focused** - one feature or fix per PR
5. **Update documentation** if needed

## 🐛 Bug Reports

When reporting bugs, please include:

- **Steps to reproduce** the issue
- **Expected vs actual behavior**
- **Browser and version**
- **OpenAPI specification** you're using (if relevant)
- **Screenshots or error logs**
- **Configuration details** (the options passed to `createAdminInterface`)

## 💡 Feature Requests

Before requesting a feature:

1. **Check existing issues** to avoid duplicates
2. **Provide clear use cases** explaining why the feature is needed
3. **Consider implementation complexity** and discuss alternatives
4. **Be open to discussion** and feedback from maintainers

## 🏗️ Project Structure

Understanding the codebase:

```
packages/openapi-rest-admin/   # The product, published to npm
├── src/app/                   # Mounting the admin or the console, and opening a service
├── src/routes/                # The pages, which put features together
├── src/features/              # Navigation, records, editing, connection, session, services, preferences
├── src/shared/                # OpenAPI parsing, API client, and interface parts
└── index.js, index.d.ts       # The public entry
apps/site/                     # The public site, which uses the published entry only
apps/console/                  # The image of the console: its page, its server, and forwarding
e2e/                           # End-to-end tests of the site and the console
apps/site/matrix/              # What the admin finds in each preset API's document
spec/                          # Product behavior and the project's lint rules
docs/adr/                      # Architecture decisions
UX.md, DESIGN.md               # Interaction rules and visual design
```

## 🚀 Release Process

Releases are handled by maintainers:

1. Features are merged into the `master` branch
2. Version is bumped following semantic versioning
3. Release notes are generated from commit messages
4. GitHub release is created with build artifacts

## 📞 Getting Help

- **GitHub Issues**: For bugs and feature requests
- **GitHub Discussions**: For questions and general discussion
- **Code Review**: PRs are reviewed by maintainers and community members

## 🙏 Recognition

Contributors are recognized in:
- GitHub contributors list
- Release notes for significant contributions
- README acknowledgments section

Thank you for contributing to OpenAPI Admin! 🎉
