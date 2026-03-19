#!/bin/bash

# 无人机轻仿真系统 - 综合功能测试脚本
# 日期：2026-03-16

echo "================================"
echo "无人机轻仿真系统 - 综合测试"
echo "================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试计数器
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# 测试函数
test_url() {
    local test_name=$1
    local url=$2
    local expected_status=$3

    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo -n "测试 $TOTAL_TESTS: $test_name ... "

    status_code=$(curl -s -o /dev/null -w "%{http_code}" "$url")

    if [ "$status_code" -eq "$expected_status" ]; then
        echo -e "${GREEN}✓ 通过${NC} (HTTP $status_code)"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        echo -e "${RED}✗ 失败${NC} (期望 $expected_status, 实际 $status_code)"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# 测试API响应
test_api() {
    local test_name=$1
    local url=$2
    local keyword=$3

    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo -n "测试 $TOTAL_TESTS: $test_name ... "

    response=$(curl -s "$url")

    if echo "$response" | grep -q "$keyword"; then
        echo -e "${GREEN}✓ 通过${NC}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        echo -e "${RED}✗ 失败${NC} (未找到 '$keyword')"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        echo "响应: $response"
        return 1
    fi
}

echo "【1/2】前端页面测试"
echo "-------------------"

test_url "首页加载" "http://localhost:5173" 200
test_url "电路仿真页面" "http://localhost:5173/circuit" 200
test_url "组装仿真页面" "http://localhost:5173/assembly" 200
test_url "故障诊断页面" "http://localhost:5173/fault" 200
test_url "飞行仿真页面" "http://localhost:5173/flight" 200

echo ""
echo "【2/2】后端API测试"
echo "------------------"

test_url "健康检查" "http://localhost:3002/health" 200
test_api "组件数据API" "http://localhost:3002/api/components" "success"
test_api "实验数据API" "http://localhost:3002/api/experiments" "success"
test_api "成绩数据API" "http://localhost:3002/api/grades" "success"

echo ""
echo "================================"
echo "测试总结"
echo "================================"
echo -e "总测试数: $TOTAL_TESTS"
echo -e "${GREEN}通过: $PASSED_TESTS${NC}"
echo -e "${RED}失败: $FAILED_TESTS${NC}"
echo ""

if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}✓ 所有测试通过！系统运行正常。${NC}"
    exit 0
else
    echo -e "${RED}✗ 有 $FAILED_TESTS 个测试失败，请检查系统配置。${NC}"
    exit 1
fi
