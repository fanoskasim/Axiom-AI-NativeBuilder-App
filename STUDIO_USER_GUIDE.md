# Axiom Studio - User Guide

## Overview

Axiom Studio is your AI-powered development environment with three main areas:
1. **Chat Panel** (Left) - Conversation with Axiom AI
2. **Project Files** (Middle) - File browser and navigation
3. **Main Workspace** (Right) - Code editor and tools

---

## Getting Started

### Access the Studio
1. Open: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
2. Log in to your account
3. Click **"Studio"** in the left sidebar
4. You'll see the 3-panel layout

---

## Chat Panel (Left Side)

### Overview
The Chat Panel is your direct line to Axiom AI. Think of it as your AI pair programmer who can:
- Answer questions about your code
- Generate new code
- Debug issues
- Explain complex concepts
- Execute commands

### Key Features

#### 1. **Conversation Modes**
Switch between modes by clicking the buttons at the top:

- **💬 Chat Mode** (Default)
  - Natural conversation with Axiom
  - Ask questions in plain English
  - Get detailed explanations
  
- **⚡ Command Mode**
  - Quick actions with slash commands
  - Type `/` to see available commands
  - Example: `/debug App.tsx`
  
- **🐛 Debug Mode**
  - Focused debugging assistance
  - Paste error messages
  - Get step-by-step solutions

#### 2. **Sending Messages**
- Type your message in the input box at the bottom
- Press **Ctrl+Enter** to send (or click the send button)
- Your message appears on the right (blue bubble)
- Axiom's response appears on the left (gray bubble)

#### 3. **Message Features**
- **Copy Message**: Click the copy icon at the bottom of any message
- **Agent Type**: Each Axiom message shows which AI agent responded (DEVELOPER, QA, etc.)
- **Timestamps**: All messages show when they were sent
- **Code Blocks**: Code in messages is syntax-highlighted with a copy button

#### 4. **File References**
Mention files in your messages using `@`:
```
Can you optimize @src/App.tsx?
```
This tells Axiom exactly which file you're talking about.

#### 5. **Quick Commands**
Use slash commands for common actions:
```
/debug App.tsx        - Start debugging session
/explain function     - Explain a function
/optimize MyComponent - Get optimization suggestions
/test HomePage        - Generate tests
/fix "error message"  - Get fix suggestions
```

#### 6. **Toggle Chat Panel**
- Click the **chevron icon (◀︎)** in the header to collapse
- Click the **chevron icon (▶︎)** when collapsed to expand
- Or press **Ctrl+B** anytime

#### 7. **Other Actions**
- **Clear Chat**: Click the trash icon to clear conversation
- **Attach Files**: Click the paperclip icon (coming soon)
- **Voice Input**: Click the microphone icon (coming soon)

---

## Project Files Panel (Middle)

### Overview
Browse and navigate your project's file structure. All your code files are organized here in a tree view.

### Key Features

#### 1. **File Tree Navigation**
- **📁 Folders**: Click to expand/collapse
  - Yellow folder icon when closed
  - Open folder icon when expanded
  - Chevron (▶︎/▼) indicates state

- **📄 Files**: Click to open in editor
  - Blue icon for TypeScript/JavaScript (.ts, .tsx, .js, .jsx)
  - Yellow icon for JSON (.json)
  - Gray icon for text files (.md, .txt)
  - Active file highlighted with blue border

#### 2. **Search Files**
- Type in the search box at the top
- Files matching your query will be highlighted
- Clear search to see all files again

#### 3. **File Actions**
- **Create New**: Click the **+** button in header
- **More Options**: Click **⋮** on active file for context menu
- **Rename**: Right-click and select Rename (coming soon)
- **Delete**: Right-click and select Delete (coming soon)

#### 4. **Statistics**
At the bottom of the panel:
- **📁 Folder count**: Total number of folders
- **📄 File count**: Total number of files

---

## Main Workspace (Right Side)

### Overview
This is where you do your actual work. The workspace has multiple tabs for different tasks.

### Available Tabs

#### 1. **📝 Code Editor** (Default)
- Full-featured Monaco Editor (same as VS Code)
- Syntax highlighting for all languages
- Auto-completion suggestions
- Error/warning indicators
- Line numbers and folding

**Editor Actions**:
- **Type Code**: Just start typing
- **Save**: Press Ctrl+S (auto-save coming soon)
- **Find**: Press Ctrl+F
- **Replace**: Press Ctrl+H
- **Format**: Press Shift+Alt+F

#### 2. **🗺️ Blueprint**
- Visual representation of your project
- See component relationships
- Interactive node graph
- Click nodes to navigate to code

#### 3. **👥 Council**
- AI agent debate chamber
- Watch agents discuss your code
- Vote on proposed changes
- See consensus decisions

#### 4. **🕒 Memory**
- Browse AI context and memory
- See what Axiom remembers
- Search through conversation history
- View learned patterns

#### 5. **👁️ Preview** (Coming Soon)
- Live preview of your application
- Hot reload on file changes
- Multiple device sizes
- Console output

### Switching Tabs
- Click any tab at the top
- Active tab is highlighted in blue
- Underline shows current tab

---

## Keyboard Shortcuts

### Global Shortcuts
- **Ctrl+B**: Toggle chat panel (collapse/expand)
- **Ctrl+/**: Focus chat input (quick message)

### Chat Panel
- **Ctrl+Enter**: Send message
- **Up Arrow**: Navigate to previous message (in input)
- **Down Arrow**: Navigate to next message (in input)

### Code Editor
- **Ctrl+S**: Save file
- **Ctrl+F**: Find in file
- **Ctrl+H**: Replace in file
- **Ctrl+Z**: Undo
- **Ctrl+Y**: Redo
- **Ctrl+/**: Toggle line comment
- **Shift+Alt+F**: Format document

---

## Resizing Panels

All panels can be resized to your preference:

### How to Resize
1. **Hover** over the vertical line between panels
2. Your cursor will change to ↔️ (resize cursor)
3. **Click and drag** left or right
4. The line will turn blue while dragging
5. **Release** when satisfied

### Size Limits
- **Chat Panel**: 300px - 800px
- **Files Panel**: 200px - 600px
- **Workspace**: Automatically fills remaining space

### Remembering Sizes
Your panel sizes are automatically saved and will be restored when you return.

---

## Best Practices

### 1. **Effective Chat Usage**
- **Be specific**: Instead of "fix this", say "fix the login error on line 42"
- **Use @mentions**: Reference specific files like "@App.tsx"
- **Try commands**: Use /debug, /explain for focused help
- **Provide context**: Share error messages or code snippets

### 2. **File Organization**
- **Expand folders** you're actively working on
- **Collapse others** to reduce clutter
- **Use search** to find files quickly
- **Keep related files** in the same folder

### 3. **Workspace Layout**
- **Collapse chat** when you need more code space
- **Narrow files panel** if you know where everything is
- **Widen chat** when having detailed conversations
- **Switch tabs** based on your current task

### 4. **Productivity Tips**
- Learn the keyboard shortcuts
- Keep chat open for quick questions
- Use command mode for repetitive tasks
- Let Axiom generate boilerplate code

---

## Common Workflows

### Workflow 1: Debug an Error
1. Copy the error message from console
2. Switch chat to **Debug Mode**
3. Paste error and describe context
4. Follow Axiom's step-by-step guidance
5. Implement suggested fix in editor
6. Test and verify

### Workflow 2: Add New Feature
1. Describe the feature in **Chat Mode**
2. Let Axiom create a blueprint
3. Review the plan in **Blueprint Tab**
4. Axiom generates code in **Code Editor**
5. Review and customize as needed
6. Test in **Preview** (coming soon)

### Workflow 3: Code Review
1. Open file in **Code Editor**
2. Ask Axiom to review: "Can you review @App.tsx?"
3. Axiom provides feedback in chat
4. Address issues one by one
5. Ask for re-review when done

### Workflow 4: Learn Something New
1. Ask Axiom to explain: "/explain React Hooks"
2. Read explanation in chat
3. Ask follow-up questions
4. Request code examples
5. Try implementing yourself
6. Ask for feedback

---

## Troubleshooting

### Chat Not Responding?
1. Check your internet connection
2. Verify you're logged in
3. Try refreshing the page
4. Check console for errors (F12)

### Files Not Loading?
1. Make sure a project is selected
2. Check project permissions
3. Try collapsing and expanding folders
4. Refresh the page if needed

### Editor Not Saving?
1. Check file permissions
2. Ensure you're connected to backend
3. Look for save confirmation
4. Try manual save (Ctrl+S)

### Panel Won't Resize?
1. Make sure you're dragging the divider line
2. Check if panel is at min/max width
3. Try refreshing the page
4. Your sizes should be restored

---

## Tips & Tricks

### 💡 **Pro Tips**
1. **Quick Focus**: Press Ctrl+/ from anywhere to start chatting
2. **Copy Code**: Hover over code blocks for copy button
3. **Multi-file Refs**: Use multiple @mentions in one message
4. **Command Chaining**: Send multiple commands in sequence
5. **Panel Presets**: Set up your ideal layout and it's saved

### 🎯 **Chat Tips**
- Start with simple questions, then get specific
- Share code snippets for better context
- Use debug mode for errors
- Ask Axiom to explain its reasoning

### 📁 **File Tips**
- Collapse folders you're not using
- Use search for large projects
- Right-click for context menu (coming soon)
- Starred files for quick access (coming soon)

### ⚡ **Speed Tips**
- Learn the keyboard shortcuts
- Use command mode for quick actions
- Keep commonly used files open
- Customize panel sizes for your workflow

---

## Getting Help

### In-App Help
- Type **"help"** in chat for assistance
- Use **/help** command for command list
- Ask Axiom any questions

### Support Resources
- Documentation: [Your docs URL]
- Community: [Your community URL]
- Report Issues: [Your issues URL]

---

## Feedback

We're constantly improving Axiom Studio. Share your feedback:
- **Feature Requests**: What would make your life easier?
- **Bug Reports**: Found something broken?
- **UX Suggestions**: How can we improve the interface?

Contact: feedback@axiom.dev (example)

---

## What's Coming Next

### 🚀 **Upcoming Features**
- Voice input for chat
- File upload to chat
- Live preview tab
- Real-time collaboration
- Git integration
- Custom themes
- Mobile support
- AI-powered refactoring
- Automated testing
- Performance profiling

---

**Last Updated**: October 24, 2025  
**Version**: 1.0.0  
**Status**: Production Ready

**Enjoy building with Axiom Studio!** 🚀
