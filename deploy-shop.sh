#!/bin/bash

# Deploy script for shop subdomain (buy.justhomeinterior.com)
# This script builds the shop-only version and prepares it for deployment

set -e  # Exit on any error

echo "🚀 Starting shop deployment build..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SHOP_BUILD_DIR="dist-shop"
REMOTE_SERVER="your-server.com"  # Replace with your server
REMOTE_PATH="/var/www/buy.justhomeinterior.com"  # Replace with your path
REMOTE_USER="your-user"  # Replace with your user

echo -e "${BLUE}📦 Building shop application...${NC}"

# Clean previous build
if [ -d "$SHOP_BUILD_DIR" ]; then
    echo -e "${YELLOW}🧹 Cleaning previous build...${NC}"
    rm -rf "$SHOP_BUILD_DIR"
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}📥 Installing dependencies...${NC}"
    npm install
fi

# Build the shop application
echo -e "${BLUE}🔨 Building shop application...${NC}"
npm run shop:build

# Check if build was successful
if [ ! -d "$SHOP_BUILD_DIR" ]; then
    echo -e "${RED}❌ Build failed! $SHOP_BUILD_DIR directory not found.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Shop build completed successfully!${NC}"

# Display build info
echo -e "${BLUE}📊 Build information:${NC}"
echo "Build directory: $SHOP_BUILD_DIR"
echo "Build size: $(du -sh $SHOP_BUILD_DIR | cut -f1)"
echo "Files created: $(find $SHOP_BUILD_DIR -type f | wc -l)"

# List main files
echo -e "${BLUE}📁 Main files:${NC}"
ls -la "$SHOP_BUILD_DIR/"

echo ""
echo -e "${GREEN}🎉 Shop build ready for deployment!${NC}"
echo ""
echo -e "${YELLOW}📋 Next steps:${NC}"
echo "1. Upload the contents of '$SHOP_BUILD_DIR/' to your server"
echo "2. Point buy.justhomeinterior.com to serve these files"
echo "3. Configure nginx to handle SPA routing"
echo ""

# Optional: Auto-deploy if server details are configured
if [ "$REMOTE_SERVER" != "your-server.com" ]; then
    echo -e "${BLUE}🚀 Auto-deploying to server...${NC}"
    
    # Create remote directory if it doesn't exist
    ssh "$REMOTE_USER@$REMOTE_SERVER" "mkdir -p $REMOTE_PATH"
    
    # Upload files
    rsync -avz --delete "$SHOP_BUILD_DIR/" "$REMOTE_USER@$REMOTE_SERVER:$REMOTE_PATH/"
    
    # Set proper permissions
    ssh "$REMOTE_USER@$REMOTE_SERVER" "chown -R www-data:www-data $REMOTE_PATH && chmod -R 755 $REMOTE_PATH"
    
    echo -e "${GREEN}✅ Deployment completed!${NC}"
    echo "Shop is now live at: https://buy.justhomeinterior.com"
else
    echo -e "${YELLOW}⚠️  Manual deployment required${NC}"
    echo "Configure REMOTE_SERVER, REMOTE_PATH, and REMOTE_USER in this script for auto-deployment"
    echo ""
    echo -e "${BLUE}Manual deployment commands:${NC}"
    echo "scp -r $SHOP_BUILD_DIR/* user@server:/path/to/buy.justhomeinterior.com/"
    echo "or"
    echo "rsync -avz --delete $SHOP_BUILD_DIR/ user@server:/path/to/buy.justhomeinterior.com/"
fi

echo ""
echo -e "${GREEN}🎯 Deployment script completed!${NC}"
