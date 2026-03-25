/**
 * NestJS REPL (Read-Eval-Print Loop) 模块入口文件
 *
 * REPL 是一种交互式编程环境，允许开发者在运行时与 NestJS 应用进行交互，
 * 无需编写完整的测试代码或启动 HTTP 服务器。
 *
 * 主要用途：
 * - 调试：快速测试服务方法和依赖注入
 * - 开发：在不重启应用的情况下验证代码逻辑
 * - 学习：探索 NestJS 应用的内部结构
 *
 * 使用示例：
 * ```typescript
 * // repl.ts
 * import { repl } from '@nestjs/core';
 * import { AppModule } from './app.module';
 *
 * async function bootstrap() {
 *   await repl(AppModule);
 * }
 * bootstrap();
 * ```
 *
 * 运行 REPL：
 * ```bash
 * npx ts-node repl.ts
 * ```
 *
 * 在 REPL 中可用的内置命令：
 * - get(token) 或 $(token): 获取 provider/controller 实例
 * - resolve(token, contextId): 解析瞬态或请求作用域的实例
 * - select(module): 选择特定模块的上下文
 * - debug(): 打印所有已注册的模块、控制器和提供者
 * - methods(token): 显示指定类的所有公共方法
 * - help(): 显示所有可用的 REPL 命令
 *
 * 使用示例（在 REPL 中）：
 * ```
 * > const userService = get(UserService)
 * > await userService.findAll()
 * > methods(UserService)
 * > debug()
 * ```
 */
export * from './repl';
