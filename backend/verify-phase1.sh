#!/bin/bash

# Phase 1 Verification Script
# Checks that all Phase 1 components are in place

echo "🔍 Verifying Phase 1: Backend Integration"
echo "=========================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PASSED=0
FAILED=0

# Check 1: APBService file exists
echo -n "✓ Checking APBService file exists... "
if [ -f "src/services/apbService.ts" ]; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Missing: src/services/apbService.ts"
  ((FAILED++))
fi

# Check 2: WebSocketServer has apbService import
echo -n "✓ Checking WebSocketServer imports apbService... "
if grep -q "import { apbService }" src/services/websocket/WebSocketServer.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Missing import in WebSocketServer.ts"
  ((FAILED++))
fi

# Check 3: WebSocketServer calls apbService.startBuild()
echo -n "✓ Checking WebSocketServer calls real APB... "
if grep -q "await apbService.startBuild" src/services/websocket/WebSocketServer.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  WebSocketServer still using simulated APB"
  ((FAILED++))
fi

# Check 4: WebSocketServer joins project rooms
echo -n "✓ Checking project room joining... "
if grep -q "socket.join(roomName)" src/services/websocket/WebSocketServer.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Missing room joining logic"
  ((FAILED++))
fi

# Check 5: server.ts uses wsServer.sendToProject()
echo -n "✓ Checking server.ts Redis subscription... "
if grep -q "wsServer.sendToProject" src/server.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Missing correct broadcast method"
  ((FAILED++))
fi

# Check 6: No active simulation code remains (ignore comments)
echo -n "✓ Checking no active setTimeout() simulation... "
if grep -v "^[[:space:]]*\/\/" src/services/websocket/WebSocketServer.ts | grep -q "await new Promise(resolve => setTimeout(resolve"; then
  echo -e "${RED}FAIL${NC}"
  echo "  Still contains active setTimeout() simulation code"
  ((FAILED++))
else
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
fi

# Check 7: APBBuildRequest imported
echo -n "✓ Checking APBBuildRequest type import... "
if grep -q "APBBuildRequest" src/services/websocket/WebSocketServer.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Missing APBBuildRequest import"
  ((FAILED++))
fi

# Check 8: ai-engine dependency accessible
echo -n "✓ Checking ai-engine integration... "
if grep -q "from '../../../ai-engine" src/services/apbService.ts; then
  echo -e "${GREEN}PASS${NC}"
  ((PASSED++))
else
  echo -e "${RED}FAIL${NC}"
  echo "  Cannot access ai-engine modules"
  ((FAILED++))
fi

echo ""
echo "=========================================="
echo -e "Results: ${GREEN}${PASSED} PASSED${NC}, ${RED}${FAILED} FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
  echo -e "${GREEN}✅ Phase 1 Implementation: COMPLETE${NC}"
  echo ""
  echo "Next Steps:"
  echo "1. Build backend: npm run build"
  echo "2. Start services: npm run dev"
  echo "3. Test with: 'build calculator' in chat"
  echo "4. Check database: SELECT * FROM project_files;"
  exit 0
else
  echo -e "${RED}❌ Phase 1 Implementation: INCOMPLETE${NC}"
  echo ""
  echo "Please review the failed checks above."
  exit 1
fi
