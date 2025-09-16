# Kenya Deal Compass

## Overview

Kenya Deal Compass is a production-grade Chrome browser extension designed for comparing prices across major Kenyan e-commerce platforms. The project combines a modern web application with a browser extension to provide real-time price comparisons, deal notifications, and Kenya-specific features like M-Pesa integration and bilingual support (English/Swahili). The system includes automatic product detection on supported sites, cross-platform price comparison, and personalized deal alerts to help Kenyan consumers make informed purchasing decisions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built using React with TypeScript, utilizing Vite as the build tool and development server. The UI follows modern design patterns with shadcn/ui components providing a consistent design system. The architecture separates the main web application (`client/`) from the browser extension (`extension/`) to handle different deployment contexts and user interactions.

### Browser Extension Architecture
The extension follows Chrome's Manifest V3 standards with a modular architecture:
- **Background Service Worker** handles persistent tasks like notifications and deal checking
- **Content Scripts** detect products on supported e-commerce sites (Jumia, Kilimall, Masoko)
- **Popup Interface** provides the main user interaction point for price comparisons
- **Options Page** manages user preferences and settings
- **Overlay System** displays price comparisons directly on product pages

### Backend API Architecture
The backend uses Express.js with TypeScript to provide RESTful APIs for:
- Product detection and data extraction
- Price comparison across multiple platforms
- Deal aggregation and notifications
- Analytics and user feedback collection
- Web scraping services with rate limiting and error handling

### Data Storage Strategy
The system employs a hybrid storage approach:
- **Extension Storage** uses Chrome's storage API for user preferences and cached data
- **Database** utilizes PostgreSQL with Drizzle ORM for persistent data
- **In-Memory Storage** provides fallback for development and caching layers

### Internationalization (i18n)
Complete bilingual support is implemented through:
- JSON-based message files for English and Swahili
- Dynamic language switching in both extension and web interfaces
- Localized content for Kenya-specific features and terminology

### Web Scraping and Data Integration
The scraping service implements:
- Site-specific selectors and configurations for each supported platform
- Rate limiting and retry logic to prevent blocking
- Structured data extraction for products, prices, and availability
- Fallback mechanisms for handling site changes

## External Dependencies

### Core Technologies
- **React 18** with TypeScript for the frontend application
- **Express.js** with TypeScript for the backend API
- **PostgreSQL** with Drizzle ORM for data persistence
- **Vite** for frontend build tooling and development

### UI and Styling
- **Tailwind CSS** for utility-first styling
- **shadcn/ui** component library based on Radix UI primitives
- **Radix UI** for accessible, unstyled component primitives

### Browser Extension APIs
- **Chrome Extension APIs** for storage, notifications, alarms, and tab management
- **Manifest V3** compliance for modern extension architecture

### Data Management
- **@tanstack/react-query** for server state management and caching
- **React Hook Form** with Zod for form handling and validation
- **Drizzle ORM** for type-safe database operations

### Development and Build Tools
- **TypeScript** for type safety across the entire stack
- **ESBuild** for backend bundling
- **PostCSS** with Autoprefixer for CSS processing

### External Services
- **Neon Database** (@neondatabase/serverless) for PostgreSQL hosting
- **Web scraping APIs** (configurable via environment variables)
- **Analytics services** (optional, privacy-focused implementation)

### Kenya-Specific Integrations
- **M-Pesa payment integration** (planned for filtering deals by payment method)
- **Kenyan e-commerce platforms** (Jumia, Kilimall, Masoko) for price data
- **Location-based services** for delivery availability in major Kenyan cities