# 🔮 Chronos-Lens

> **See Your Data Through Time — The Ultimate OpenMetadata Companion for VS Code**

[![VS Code Extension](https://img.shields.io/badge/VS%20Code-Extension-blue.svg)](https://code.visualstudio.com/)
[![OpenMetadata](https://img.shields.io/badge/Powered%20by-OpenMetadata-orange.svg)](https://open-metadata.org/)
[![Hackathon](https://img.shields.io/badge/Hackathon-Ready-ff69b4.svg)](./DEMO.md)

Chronos-Lens brings the full power of **OpenMetadata** directly into your VS Code workspace. Get instant context on any table, column, or SQL reference without leaving your editor.

## ✨ Features

### 🔍 **Data Discovery & Browsing**
- **Smart Table Detection**: Automatically detects table references in SQL files
- **Live Context Following**: Sidebar updates as you navigate your codebase
- **Tag-Based Discovery**: Find tables by classifications (PII, Tier 1, etc.)
- **Service Browser**: Explore databases, schemas, and tables hierarchically
- **Search Integration**: Jump directly to any table in OpenMetadata

### 📊 **Rich Metadata Context**
- **Full Table Schemas**: View all columns with data types and descriptions
- **Nested Column Support**: Drill into complex types (structs, arrays)
- **Ownership Info**: See who owns the data and how to contact them
- **Tag Classifications**: Visual badges for PII, sensitivity tiers, compliance
- **Table Descriptions**: Understand what each table represents

### 🧬 **Interactive Lineage**
- **Visual Graph**: Beautiful ReactFlow-powered lineage visualization
- **Upstream/Downstream**: See what feeds your table and what depends on it
- **Impact Analysis**: Understand the blast radius of changes
- **MiniMap & Controls**: Navigate large lineage graphs with ease
- **Warning Highlighting**: PII and deprecated tables visually flagged

### ✅ **Data Quality Dashboard**
- **Quality Score**: At-a-glance health status (Healthy/Warning/Critical)
- **Test Results**: Latest pass/fail status for all test cases
- **Test History**: Timestamped results with detailed messages
- **Suite Overview**: See which test suites are attached to each table
- **Failed Test Alerts**: Badge notifications in the sidebar

### 🎯 **Smart SQL Integration**
- **Hover Providers**: Hover over table names to see metadata
- **CodeLens Actions**: One-click access to context, lineage, and quality
- **Multi-Language Support**: Works with SQL, dbt/Jinja, and more
- **Reference Resolution**: Intelligent parsing of table references

### 🚀 **Data Health Dashboard** (WOW Feature)
The crown jewel — a comprehensive health overview showing:
- **Health Score**: Weighted score across metadata, quality, and lineage
- **Risk Indicators**: Tables with failing tests, missing owners, or PII
- **Recent Activity**: Timeline of changes and test runs
- **Quick Actions**: Fix issues directly from the dashboard

## 🎬 Demo

[![Chronos-Lens Demo Video](https://img.shields.io/badge/▶️-Watch%20Demo-red.svg)](./DEMO.md)

**[📺 Watch the Full Demo](./DEMO.md)** — See Chronos-Lens in action with sample data!

## 🚀 Quick Start

### Installation

#### From VSIX (Recommended for Hackathon)
```bash
# Download chronos-lens-1.0.0.vsix
code --install-extension chronos-lens-1.0.0.vsix
```

#### From VS Code Marketplace
```bash
# Coming soon!
ext install chronos-lens
```

### Configuration

Open VS Code settings (`Cmd/Ctrl + ,`) and search for "Chronos-Lens":

| Setting | Default | Description |
|---------|---------|-------------|
| `chronosLens.serverUrl` | `http://localhost:8585` | Your OpenMetadata server URL |
| `chronosLens.jwtToken` | Auto-login | JWT for authenticated requests |
| `chronosLens.apiTimeoutMs` | `8000` | API request timeout |

### One-Line Setup
```bash
# The extension auto-configures with OpenMetadata defaults!
# Just ensure OpenMetadata is running on localhost:8585
```

## 📖 Usage Guide

### 1. Open a SQL File
```sql
-- Any SQL file works!
SELECT * FROM sample_data.ecommerce_db.shopify.dim_address;
```

### 2. View Live Context
The **Chronos-Lens sidebar** automatically shows context for the table under your cursor!

### 3. Open the Dashboard
- **Command Palette**: `Cmd/Ctrl + Shift + P` → "Chronos-Lens: Open Lens"
- **Sidebar**: Click "Open Context Dashboard"
- **CodeLens**: Click "🔮 Show Context" above SQL references

### 4. Explore
- **Overview**: See everything at a glance
- **Metadata**: Deep-dive into columns, tags, owners
- **Lineage**: Visual dependency graph
- **Quality**: Test results and health status

## 🛠️ Commands

| Command | Keybinding | Description |
|---------|------------|-------------|
| `Chronos-Lens: Open Lens` | - | Open full dashboard |
| `Chronos-Lens: Show Current File Context` | - | Context for active file |
| `Chronos-Lens: Show Lineage` | - | Visual lineage graph |
| `Chronos-Lens: Show Quality` | - | Data quality dashboard |
| `Chronos-Lens: Check Connection` | - | Verify OM connectivity |
| `Chronos-Lens: Refresh Navigation` | - | Update sidebar context |

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    VS Code Extension                      │
├─────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │   Sidebar   │  │  CodeLens    │  │   Hover      │   │
│  │  Provider   │  │  Provider    │  │  Provider    │   │
│  └──────┬──────┘  └──────┬───────┘  └──────┬───────┘   │
│         └─────────────────┴──────────────────┘          │
│                         │                               │
│              ┌──────────┴──────────┐                  │
│              │   OpenMetadata API    │                  │
│              │    Client (OM SDK)    │                  │
│              └──────────┬──────────────┘                  │
│                         │                               │
│              ┌──────────┴──────────┐                  │
│              │   React Webviews      │                  │
│              │  (Dashboard UI)       │                  │
│              └───────────────────────┘                  │
└─────────────────────────────────────────────────────────┘
```

## 🔧 Development

```bash
# Clone and setup
git clone <repo-url>
cd chronos-lens
npm install

# Build extension + webview
npm run build

# Package for distribution
npm run package

# Install locally
code --install-extension chronos-lens-1.0.0.vsix
```

## 🎨 Design System

Chronos-Lens features a **dark-mode-first** design with:
- 🌌 Glassmorphism panels and cards
- ✨ Subtle animations and transitions
- 🎨 VS Code theme integration
- 📱 Responsive layouts
- ♿ Accessibility-first components

## 🤝 OpenMetadata Integration

Chronos-Lens leverages the full OpenMetadata API:

- **Tables API**: Schema, metadata, tags, owners
- **Lineage API**: Upstream/downstream dependencies
- **Test Suites API**: Quality tests and results
- **Search API**: Discovery and autocomplete
- **Users API**: Team and ownership info

## 🏆 Hackathon Highlights

### What Makes This Special

1. **Zero-Config Setup**: Auto-login with default credentials
2. **Real-Time Context**: Sidebar follows your cursor
3. **Stunning Visuals**: Glassmorphism UI with smooth animations
4. **Full Feature Depth**: Not just lineage — metadata, quality, ownership
5. **VS Code Native**: Feels like part of the editor

### Demo Flow
See **[DEMO.md](./DEMO.md)** for the complete hackathon presentation script!

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

- Built with ❤️ for the OpenMetadata community
- Powered by [ReactFlow](https://reactflow.dev/) for lineage graphs
- Styled with [Tailwind CSS](https://tailwindcss.com/)

---

**Made for Hackathons. Built for Production.**

🔮 **Chronos-Lens** — Because good data deserves great tools.
