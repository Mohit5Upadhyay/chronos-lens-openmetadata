# 🔮 Chronos-Lens

> **From Code to Context, Instantly. The Ultimate OpenMetadata Companion for VS Code.**

<div align="center">

[![View on GitHub](https://img.shields.io/badge/View%20on-GitHub-blue.svg)](https://github.com/anuj123upadhyay/chronos-lens-openmetadata)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![OpenMetadata](https://img.shields.io/badge/Powered%20by-OpenMetadata-orange.svg)](https://open-metadata.org/)
[![GitHub issues](https://img.shields.io/github/issues/anuj123upadhyay/chronos-lens-openmetadata)](https://github.com/anuj123upadhyay/chronos-lens-openmetadata/issues)
[![GitHub forks](https://img.shields.io/github/forks/anuj123upadhyay/chronos-lens-openmetadata)](https://github.com/anuj123upadhyay/chronos-lens-openmetadata/network)
[![GitHub stars](https://img.shields.io/github/stars/anuj123upadhyay/chronos-lens-openmetadata)](https://github.com/anuj123upadhyay/chronos-lens-openmetadata/stargazers)

</div>

Chronos-Lens brings the full power of **OpenMetadata** directly into your VS Code workspace. Get instant context on any table, column, or SQL reference without leaving your editor.

## 🎬 Demo Video

<div align="center">

[![Chronos-Lens Demo Video](https://img.youtube.com/vi/qrSK0G8kiWk/0.jpg)](https://www.youtube.com/watch?v=qrSK0G8kiWk)

**[📺 Watch the Full Demo on YouTube](https://www.youtube.com/watch?v=qrSK0G8kiWk)**

</div>

## ✨ Features

### 🔍 **Data Discovery & Browsing**
- **Smart Table Detection**: Automatically detects table references in SQL files.
- **Live Context Following**: Sidebar updates as you navigate your codebase.
- **Tag-Based Discovery**: Find tables by classifications (PII, Tier 1, etc.).
- **Service Browser**: Explore databases, schemas, and tables hierarchically.
- **Search Integration**: Jump directly to any table in OpenMetadata.

### 📊 **Rich Metadata Context**
- **Full Table Schemas**: View all columns with data types and descriptions.
- **Nested Column Support**: Drill into complex types (structs, arrays).
- **Ownership Info**: See who owns the data and how to contact them.
- **Tag Classifications**: Visual badges for PII, sensitivity tiers, compliance.
- **Table Descriptions**: Understand what each table represents.

### 🧬 **Interactive Lineage**
- **Visual Graph**: Beautiful ReactFlow-powered lineage visualization.
- **Upstream/Downstream**: See what feeds your table and what depends on it.
- **Impact Analysis**: Understand the blast radius of changes.
- **MiniMap & Controls**: Navigate large lineage graphs with ease.
- **Warning Highlighting**: PII and deprecated tables visually flagged.

### ✅ **Data Quality Dashboard**
- **Quality Score**: At-a-glance health status (Healthy/Warning/Critical).
- **Test Results**: Latest pass/fail status for all test cases.
- **Test History**: Timestamped results with detailed messages.
- **Suite Overview**: See which test suites are attached to each table.
- **Failed Test Alerts**: Badge notifications in the sidebar.

## 🚀 Data Health Dashboard (WOW Feature)
The crown jewel — a comprehensive health overview showing:
- **Health Score**: Weighted score across metadata, quality, and lineage.
- **Risk Indicators**: Tables with failing tests, missing owners, or PII.
- **Recent Activity**: Timeline of changes and test runs.
- **Quick Actions**: Fix issues directly from the dashboard.

## The Problem: Bridging Code and Metadata

In modern data workflows, developers, analysts, and data scientists spend most of their time in an IDE like VS Code, writing SQL, Python, or dbt models. However, the critical metadata that provides context about the data—such as schema, ownership, data quality, and lineage—lives in a separate platform like OpenMetadata.

This separation forces a constant and inefficient context switch:
1.  **Leave the Editor**: Stop your coding workflow.
2.  **Open a Browser**: Navigate to the OpenMetadata UI.
3.  **Search for the Asset**: Manually find the table or column you were just working on.
4.  **Piece Together Information**: Hunt through different tabs for lineage, quality, and schema details.

This friction slows down development, makes it harder to assess the impact of changes, and discourages proactive data quality checks.

## The Solution: Chronos-Lens

**Chronos-Lens eliminates this context switch entirely.** It brings the rich, contextual power of OpenMetadata directly into your VS Code workspace, integrating seamlessly with your coding environment.

As you write code, Chronos-Lens intelligently detects table references and automatically surfaces the most critical information in real-time:
-   **Instant Context in the Sidebar**: See a table's description, tags, owner, and data quality score without leaving your file.
-   **One-Click Dashboards**: Launch a comprehensive dashboard to view a table's full schema, interactive lineage graph, and detailed data quality test results.
-   **In-Editor Hovers and CodeLens**: Get quick metadata previews.

By embedding metadata where it's most needed, Chronos-Lens empowers you to write safer, more informed code, understand the full lifecycle of your data, and maintain high data quality standards with zero friction.

## 📖 How It Works

Chronos-Lens is a VS Code extension built with TypeScript that communicates with your OpenMetadata instance. It comprises two main parts:

1.  **VS Code Extension (Backend)**: This runs in the main VS Code process and is responsible for:
    *   Detecting table references in your code (`.sql`, `.py`, etc.).
    *   Providing CodeLens, Hover, and Sidebar functionality.
    *   Making API calls to the OpenMetadata server to fetch metadata, lineage, and quality information.
    *   Serving the React-based webview panels.

2.  **Webview Panels (Frontend)**: These are React applications that run inside a VS Code webview. They are responsible for:
    *   Rendering the rich UI for the dashboards (Context, Lineage, Quality).
    *   Visualizing the lineage graph using ReactFlow.
    *   Displaying data quality test results and schema information in a user-friendly way.

The extension and webview communicate via a message-passing API, allowing the frontend to request data from the backend and the backend to push updates to the frontend.

## 🚀 Quick Start

### Installation

#### From VS Code Marketplace
```bash
# Search for "Chronos-Lens" in the VS Code Marketplace and click Install.

```

#### From VSIX (Manual Install)
```bash

# Fork the repository and clone it locally
git clone htts://github.com/anuj123upadhyay/chronos-lens-openmetadata.git
# Navigate to the extension directory
cd chronos-lens-openmetadata
# Install dependencies and build the extension
npm install

# Run
code --new-window --extensionDevelopmentPath=<EXTENSION DEVELOPMENT PATH> <Which Project You Want To Open>
```

### Configuration

Open VS Code settings (`Cmd/Ctrl + ,`) and search for "Chronos-Lens":

| Setting | Default | Description |
|---------|---------|-------------|
| `chronosLens.serverUrl` | `http://localhost:8585` | Your OpenMetadata server URL. |
| `chronosLens.jwtToken` | Auto-login | JWT for authenticated requests. |
| `chronosLens.apiTimeoutMs` | `8000` | API request timeout in milliseconds. |

## 🤝 Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

1.  **Fork the Project**
2.  **Create your Feature Branch** (`git checkout -b feature/AmazingFeature`)
3.  **Commit your Changes** (`git commit -m 'Add some AmazingFeature'`)
4.  **Push to the Branch** (`git push origin feature/AmazingFeature`)
5.  **Open a Pull Request**


## 📞 Contact

<div align="center">

Developed by **Anuj Kumar Upadhyay** & **Mohit Upadhyay**

</div>

## 📄 License

Distributed under the MIT License. See [LICENSE](./LICENSE) for more information.

