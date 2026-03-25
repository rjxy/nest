/**
 * REPL 原生命令定义
 *
 * 本文件定义了 REPL 环境中的原生命令（以点号开头的命令，如 .help）。
 * 这些命令是 Node.js REPL 的内置功能，与 NestJS 的 REPL 函数不同。
 *
 * 命令类型对比：
 * - 原生命令：以点号开头，如 .help、.exit、.clear
 * - REPL 函数：直接调用，如 get()、debug()、methods()
 */

import type { REPLServer } from 'repl';

/**
 * 列出所有可用的 REPL 命令
 *
 * 遍历 REPL 服务器中注册的所有命令，并输出其名称和帮助信息。
 * 此函数参考了 Node.js 核心 REPL 模块的实现。
 *
 * @param replServer - Node.js REPL 服务器实例
 *
 * 输出格式：
 * ```
 * .help    Show REPL options
 * .exit    Exit the REPL
 * .clear   Reset the REPL context
 * ```
 *
 * @see https://github.com/nodejs/node/blob/58b60c1393dd65cd228a8b0084a19acd2c1d16aa/lib/repl.js#L1741-L1759
 */
function listAllCommands(replServer: REPLServer) {
  Object.keys(replServer.commands)
    .sort() // 按字母顺序排序
    .forEach(name => {
      const cmd = replServer.commands[name];
      if (cmd) {
        // 输出格式：命令名\t帮助信息
        replServer.output.write(`${name}\t${cmd.help || ''}\n`);
      }
    });
}

/**
 * 在 REPL 服务器上定义默认命令
 *
 * 重写 REPL 的 .help 命令，使其同时支持：
 * 1. 显示 REPL 原生命令列表
 * 2. 显示 NestJS REPL 函数列表
 * 3. 查看特定命令/函数的详细帮助
 *
 * @param replServer - Node.js REPL 服务器实例
 *
 * 使用示例：
 * ```
 * > .help
 * .help    Show REPL options
 * .exit    Exit the REPL
 *
 * You can call .help on any function listed below (e.g.: help.help):
 *
 * debug - Print all registered modules...
 * get - Retrieves an instance of either injectable...
 * help - Display all available REPL native functions
 * methods - Display all public methods...
 * resolve - Resolves transient or request-scoped instance...
 * select - Allows navigating through the modules tree...
 *
 * Press Ctrl+C to abort current expression, Ctrl+D to exit the REPL
 *
 * > .help get
 * Retrieves an instance of either injectable or controller...
 * Interface: get(token: InjectionToken) => any
 * ```
 */
export function defineDefaultCommandsOnRepl(replServer: REPLServer): void {
  replServer.defineCommand('help', {
    help: 'Show REPL options',
    action(name?: string) {
      // 清除当前正在输入的命令缓冲区
      this.clearBufferedCommand();

      if (name) {
        // 如果提供了命令名，显示该命令的详细帮助
        // 首先检查原生命令（以点号开头的），然后检查 NestJS REPL 函数
        const nativeCommandOrFunction =
          this.commands[name] || this.context[name];

        // 注意：
        // - 如果是从 context 获取的（NestJS 函数），它有一个 help getter，
        //   调用时会输出帮助信息并返回 undefined
        // - 如果是从 commands 获取的（原生命令），它有一个 help 属性，
        //   返回帮助字符串
        const helpMessage = nativeCommandOrFunction?.help;
        if (helpMessage) {
          this.output.write(`${helpMessage}\n`);
        }
      } else {
        // 没有提供命令名，显示完整帮助
        // 1. 显示所有原生命令
        listAllCommands(this);
        this.output.write('\n\n');

        // 2. 调用 NestJS help() 函数显示所有 REPL 函数
        this.context.help();

        // 3. 显示退出提示
        this.output.write(
          '\nPress Ctrl+C to abort current expression, Ctrl+D to exit the REPL\n',
        );
      }

      // 重新显示命令提示符
      this.displayPrompt();
    },
  });
}
