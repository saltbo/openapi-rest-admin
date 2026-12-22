#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function runCommand(command, description) {
  log(`\n🔄 ${description}...`, 'blue');
  try {
    const output = execSync(command, { stdio: 'inherit' });
    log(`✅ ${description} 完成`, 'green');
    return output;
  } catch (error) {
    log(`❌ ${description} 失败: ${error.message}`, 'red');
    process.exit(1);
  }
}

function checkNpmLogin() {
  try {
    execSync('npm whoami', { stdio: 'pipe' });
    log('✅ 已登录 npm', 'green');
  } catch (error) {
    log('❌ 未登录 npm，请先运行: npm login', 'red');
    process.exit(1);
  }
}

function updateVersion(isDryRun = false) {
  const packagePath = path.join(__dirname, '..', 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

  log(`当前版本: ${packageJson.version}`, 'yellow');
  const args = process.argv.slice(2).filter(arg => arg !== '--dry-run');
  const versionType = args[0] || 'patch';

  if (!['major', 'minor', 'patch'].includes(versionType)) {
    log('❌ 版本类型必须是: major, minor, patch', 'red');
    process.exit(1);
  }

  if (isDryRun) {
    log(`⚠️  Dry-run 模式，跳过版本更新 (${versionType})`, 'yellow');
  } else {
    runCommand(`npm version ${versionType} --no-git-tag-version`, `更新版本 (${versionType})`);
    const { version } = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    runCommand(`git commit -m ${version} -- package.json`, `提交版本 ${version}`);
    runCommand(`git tag -a v${version} -m ${version}`, `创建标签 v${version}`);
  }
}

function getRegistry() {
  try {
    const output = execSync('npm config get registry', { encoding: 'utf8' });
    return output.trim();
  } catch (error) {
    return 'https://registry.npmjs.org/';
  }
}

function setRegistry(registryUrl, description) {
  runCommand(`npm config set registry ${registryUrl}`, description);
}

function restoreRegistry(originalRegistry) {
  if (originalRegistry && originalRegistry !== 'https://registry.npmjs.org/') {
    runCommand(`npm config set registry ${originalRegistry}`, '恢复原始 registry');
  }
}

function main() {
  process.chdir(path.join(__dirname, '..'));
  log('🚀 开始 npm 发布流程', 'blue');

  const isDryRun = process.argv.includes('--dry-run');
  const originalRegistry = getRegistry();
  log(`当前 registry: ${originalRegistry}`, 'yellow');
  const isUsingMirror = originalRegistry.includes('npmmirror.com') ||
                       originalRegistry.includes('cnpmjs.org') ||
                       originalRegistry.includes('taobao.org');

  const publishRegistry = isUsingMirror ? 'https://registry.npmjs.org/' : originalRegistry;

  if (isUsingMirror) {
    log('⚠️  检测到使用镜像源，将使用官方 registry 进行发布', 'yellow');
    log(`📡 发布 registry: ${publishRegistry}`, 'blue');
  }

  try {
    if (!isDryRun) {
      if (isUsingMirror) {
        setRegistry(publishRegistry, '临时切换到官方 npm registry');
      }
      checkNpmLogin();
    } else {
      log('⚠️  Dry-run 模式，跳过 npm 登录检查', 'yellow');
    }
    updateVersion(isDryRun);
    runCommand('rm -rf dist', '清理之前的构建');
    runCommand('pnpm run build', '构建项目');
    if (!fs.existsSync('dist/assets')) {
      log('❌ 构建产物不存在: dist/assets', 'red');
      process.exit(1);
    }

    const assets = fs.readdirSync('dist/assets');
    const jsFiles = assets.filter(file => file.endsWith('.js'));

    log(`\n📦 构建产物:`, 'yellow');
    log(`  JS 文件: ${jsFiles.length} 个`, 'blue');
    jsFiles.forEach(file => log(`    - ${file}`, 'blue'));
    if (isDryRun) {
      log(`发布时使用 registry: ${publishRegistry}`, 'blue');
      runCommand(`npm publish --dry-run --registry ${publishRegistry}`, '模拟发布 (dry run)');
      log('🎉 模拟发布完成！运行 pnpm run publish:npm 进行实际发布', 'green');
    } else {
      log(`发布时使用 registry: ${publishRegistry}`, 'blue');
      runCommand(`npm publish --registry ${publishRegistry}`, '发布到 npm');
      log('🎉 发布成功！', 'green');

      const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
      log(`📦 包名: ${packageJson.name}`, 'blue');
      log(`🏷️  版本: ${packageJson.version}`, 'blue');
      log(`🔗 安装命令: npm install ${packageJson.name}`, 'yellow');
    }
  } finally {
    if (isUsingMirror && !isDryRun) {
      restoreRegistry(originalRegistry);
      log(`✅ 已恢复原始 registry: ${originalRegistry}`, 'green');
    }
  }
}

main();
