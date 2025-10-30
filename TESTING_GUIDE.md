# Testing Guide - AI Chat Enhancements

**Date**: 2025-10-25  
**Status**: Ready for Testing  
**Frontend URL**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai

---

## 🚀 Quick Testing Steps

### 1. Access the Application
Open: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai

**Expected**: Login page or Studio interface

---

### 2. Test Intent Recognition

#### Test 2.1: Calculator Build
**Action**: Type in chat: `build calculator`

**Expected Results**:
1. ✅ Intent detection notification appears: "🎯 Detected request to build calculator. Starting APB..."
2. ✅ Confirmation message: "🚀 I understand you want to build a calculator!..."
3. ✅ APB build starts automatically
4. ✅ Progress updates appear:
   - 📦 blueprint: Analyzing requirements... (10%)
   - 📦 blueprint: Blueprint created successfully (25%)
   - 📦 scaffolding: Generating project structure... (40%)
   - 📦 implementation: Generating code files... (60%)
   - 📦 implementation: Writing components... (80%)
   - 📦 quality_check: Running quality checks... (90%)
   - ✅ Project built successfully! (100%)
5. ✅ File list displayed with generated files

**Debug**: If intent not detected, check browser console and backend logs for intent recognition output.

---

#### Test 2.2: Dashboard Build
**Action**: Type in chat: `create social media dashboard`

**Expected Results**:
1. ✅ Intent detection notification with projectType: 'dashboard'
2. ✅ APB starts building dashboard
3. ✅ Dashboard-specific files generated

---

#### Test 2.3: Website Build
**Action**: Type in chat: `make a portfolio website`

**Expected Results**:
1. ✅ Intent detection notification with projectType: 'website'
2. ✅ APB starts building website
3. ✅ Website template files generated

---

### 3. Test Conversation Memory

#### Test 3.1: Follow-up Question
**Step 1**: Type: `build calculator`
→ Wait for APB to complete

**Step 2**: Type: `what operations does it support?`

**Expected Results**:
1. ✅ AI responds with calculator operations (without asking "which calculator?")
2. ✅ Response is contextual (mentions basic arithmetic: +, -, *, /)
3. ✅ No clarification questions

**Why**: AI should remember the previous calculator build from conversation history.

---

#### Test 3.2: Multi-Turn Conversation
**Turn 1**: Type: `hello`
→ AI responds with greeting

**Turn 2**: Type: `what can you help me with?`
→ AI responds with capabilities

**Turn 3**: Type: `can you build a todo app?`
→ AI should recognize build intent (no APB pattern match, but should understand)

**Turn 4**: Type: `what features will it have?`
→ AI should respond about todo app features (remembering context)

**Expected Results**:
1. ✅ Each response maintains conversation context
2. ✅ AI doesn't ask "what are you referring to?" in Turn 4
3. ✅ Coherent conversation flow

---

### 4. Test Edge Cases

#### Test 4.1: False Positive Prevention
**Action**: Type: `how do I build a calculator in JavaScript?`

**Expected Results**:
1. ❌ Should NOT trigger APB auto-build
2. ✅ Should respond with explanation/tutorial in chat
3. ✅ Intent type should be 'explain' or 'chat', NOT 'build'

**Why**: This is a question ABOUT building, not a command TO build.

---

#### Test 4.2: Generic Chat
**Action**: Type: `what's the weather like?`

**Expected Results**:
1. ❌ No intent detection notification
2. ✅ Normal chat response (might say it can't check weather)
3. ✅ Intent type should be 'chat' or 'unknown'

---

#### Test 4.3: Debug Request
**Action**: Type: `I'm getting an error in my code`

**Expected Results**:
1. ✅ Intent type should be 'debug'
2. ✅ AI asks for error details or code
3. ❌ Should NOT trigger APB

---

### 5. Test WebSocket Connection

#### Test 5.1: Connection Status
**Action**: Open Studio page

**Expected**:
1. ✅ Green WiFi icon in chat header
2. ✅ "Axiom Chat" title (no "Offline" text)
3. ✅ Browser console shows: "✅ WebSocket connected"

---

#### Test 5.2: Connection Stability
**Action**: Send multiple messages quickly

**Expected**:
1. ✅ All messages processed
2. ✅ No disconnection errors
3. ✅ Streaming works smoothly

---

### 6. Test Persistent Conversation ID

#### Test 6.1: Check Console Logs
**Action**: 
1. Open browser Developer Tools (F12)
2. Go to Console tab
3. Send a message in chat

**Expected Log**:
```
[ChatPanel] Sent AI chat request: chat-XXX-TIMESTAMP conversationId: conv-user-dev-123-TIMESTAMP
```

**Verification**:
- ✅ Same conversationId for all messages in session
- ✅ conversationId format: `conv-user-dev-123-{timestamp}`
- ✅ Timestamp part is fixed (created once on component mount)

---

## 🐛 Debugging Tips

### Backend Logs
```bash
cd /home/user/axiom-monorepo
pm2 logs axiom-backend --nostream --lines 50
```

**Look for**:
- `[WebSocket] Detected intent:` - Shows intent recognition result
- `[WebSocket] Auto-triggering APB build for:` - Confirms APB trigger
- `conversationMemory.addMessage` - Confirms memory storage

---

### Frontend Console Logs
**Open Browser DevTools** (F12) → Console

**Look for**:
- `[ChatPanel] Intent detected:` - Frontend received intent event
- `[ChatPanel] Sent AI chat request:` - Message sent with conversationId
- `✅ WebSocket connected` - Connection successful

---

### Intent Recognition Debug
**Backend**: Add logging to see what patterns matched:
```typescript
// In intentRecognition.ts
console.log('Testing message:', message);
console.log('Matched patterns:', matchedPatterns);
console.log('Intent result:', intent);
```

---

### Conversation Memory Debug
**Backend**: Check memory storage:
```typescript
// In WebSocketServer.ts after addMessage
const stats = conversationMemory.getStats(conversationId);
console.log('Conversation stats:', stats);
console.log('History:', conversationMemory.getFormattedHistory(conversationId));
```

---

## ✅ Success Criteria Checklist

### Intent Recognition ✅
- [ ] "build calculator" triggers APB
- [ ] "create dashboard" triggers APB  
- [ ] "make website" triggers APB
- [ ] Intent notification shows on frontend
- [ ] No clarifying questions for clear intents
- [ ] False positives avoided (questions don't trigger)

### Conversation Memory ✅
- [ ] Follow-up questions use context
- [ ] AI remembers previous messages
- [ ] Same conversationId across session
- [ ] Multi-turn conversations work
- [ ] History passed to AI correctly

### WebSocket Stability ✅
- [ ] Connection stays active
- [ ] No disconnection errors
- [ ] Streaming works smoothly
- [ ] Intent events received

---

## 📊 Manual Testing Checklist

Copy this checklist and mark as you test:

```
[ ] Test 2.1: Calculator build - Intent detected
[ ] Test 2.1: Calculator build - APB triggered
[ ] Test 2.1: Calculator build - Files generated
[ ] Test 2.2: Dashboard build - Works correctly
[ ] Test 2.3: Website build - Works correctly
[ ] Test 3.1: Follow-up question - Context maintained
[ ] Test 3.2: Multi-turn conversation - Coherent
[ ] Test 4.1: False positive prevention - No wrong trigger
[ ] Test 4.2: Generic chat - Normal response
[ ] Test 4.3: Debug request - Correct intent type
[ ] Test 5.1: Connection status - Green indicator
[ ] Test 5.2: Connection stability - No errors
[ ] Test 6.1: Persistent conversationId - Verified in logs
```

---

## 🚨 Known Issues to Watch For

1. **WebSocket Reconnection**: If user refreshes page, conversationId resets
   - **Status**: Known limitation, documented for future improvement
   
2. **Memory Storage**: In-memory only, lost on backend restart
   - **Status**: Acceptable for development, needs DB for production
   
3. **False Positives**: Questions about building might trigger APB
   - **Status**: Pattern matching limitation, needs improvement

---

## 📝 Test Results Template

Use this template to report results:

```markdown
## Test Results - [Your Name] - [Date/Time]

### Environment
- Frontend URL: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
- Backend: Running on port 3001
- Browser: [Chrome/Firefox/Safari/Edge] [Version]

### Intent Recognition Tests
- [ ] Calculator: PASS / FAIL - Notes:
- [ ] Dashboard: PASS / FAIL - Notes:
- [ ] Website: PASS / FAIL - Notes:
- [ ] False Positive: PASS / FAIL - Notes:

### Conversation Memory Tests
- [ ] Follow-up Question: PASS / FAIL - Notes:
- [ ] Multi-turn: PASS / FAIL - Notes:

### Issues Found
1. [Issue description]
   - Steps to reproduce:
   - Expected:
   - Actual:
   - Severity: Low / Medium / High

### Overall Assessment
- [ ] Ready for Production
- [ ] Needs Minor Fixes
- [ ] Needs Major Work

### Comments
[Additional notes, suggestions, observations]
```

---

## 🎉 Next Steps After Testing

1. **If all tests pass**:
   - Mark implementation as production-ready
   - Document any minor issues for future improvement
   - Proceed with user acceptance testing

2. **If critical issues found**:
   - Document issues in detail
   - Fix critical bugs
   - Re-run test suite

3. **Future Enhancements**:
   - Database migration for conversation memory
   - ML-based intent classification
   - Conversation persistence across sessions
   - Intent confidence confirmation dialog
