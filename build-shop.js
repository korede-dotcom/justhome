#!/usr/bin/env node

// Simple Node.js script to build the shop application
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 Building shop application...');

try {
  // Check if vite.config.shop.ts exists
  if (!fs.existsSync('vite.config.shop.ts')) {
    console.error('❌ vite.config.shop.ts not found!');
    process.exit(1);
  }

  // Check if shop.html exists
  if (!fs.existsSync('shop.html')) {
    console.error('❌ shop.html not found!');
    process.exit(1);
  }

  // Run the build command
  console.log('📦 Running vite build...');
  execSync('npx vite build --config vite.config.shop.ts', { 
    stdio: 'inherit',
    cwd: process.cwd()
  });

  // Check if build was successful
  if (fs.existsSync('dist-shop')) {
    console.log('✅ Shop build completed successfully!');
    
    // Show build info
    const stats = fs.statSync('dist-shop');
    console.log(`📁 Build directory: dist-shop`);
    
    // List files in dist-shop
    const files = fs.readdirSync('dist-shop');
    console.log('📋 Generated files:');
    files.forEach(file => {
      console.log(`  - ${file}`);
    });
    
    console.log('\n🎉 Shop build ready for deployment!');
    console.log('📤 Upload the contents of dist-shop/ to buy.justhomeinterior.com');
    
  } else {
    console.error('❌ Build failed - dist-shop directory not created');
    process.exit(1);
  }

} catch (error) {
  console.error('❌ Build failed:', error.message);
  process.exit(1);
}
