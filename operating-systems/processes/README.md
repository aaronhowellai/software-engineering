# Simple Process Execution (Linux VM Lab)

I completed this exercise alongside **Section 3/10 ("The Anatomy of a Process")**, lesson **"Simple Process Execution"**, in Hussein Nasser's [*Fundamentals of Operating Systems*](https://www.udemy.com/course/fundamentals-of-operating-systems/) course. I spun up a local Ubuntu 26.04.1 LTS (`aarch64`) virtual machine on macOS using **Multipass** so I could inspect real Linux kernel structures (`/proc`), compile C down to ARM64 assembly and an ELF binary, and step through CPU registers and the Program Counter (`pc`) in **GDB**.

## What I Built & Explored

- A minimal C program ([test.c](test.c)) that adds two integers, prints the result (`printf`), and increments `c`.
- Generated ARMv8-A assembly ([test.s](test.s)) via `gcc -S test.c -o test.s`, showing the `.rodata` string literal, stack frame setup, `mov`/`str`/`ldr`/`add` instructions, and `bl printf` call.
- A debug-enabled ELF executable (`gcc -g test.c -o test`), inspected raw (`cat test`) to confirm ELF headers, dynamic linker path, linked `libc.so.6` symbols, and DWARF debug info.
- Live inspection of the shell process (`bash`, PID `8528`) through `/proc/$$/status`, `/proc/$$/maps`, and `/proc/$$/fd`.
- Line-by-line GDB execution observing how `pc`, `x0`, `x1`, `sp`, and `x30` (link register) evolve during execution.

## Linux VM Workflow & Skills Used (In Order)

1. **Provision a Linux VM on macOS (Virtualization / CLI Tooling):**
   - Installed Multipass (`1.17.2`) via Homebrew (`brew install multipass`).
   - Launched an Ubuntu instance (`multipass launch --name os-course`) and attached via SSH (`multipass shell os-course`, retrying once after an initial `No route to host`).
2. **Install C Compilation & Systems Debugging Tools (Package Management):**
   - Ran `sudo apt update` and installed `build-essential`, `gdb`, `strace`, `ltrace`, `procps`, `psmisc`, `lsof`, and `binutils`.
     - `strace`, `procps`, `psmisc`, and `lsof` were already at the newest versions; `gcc`/`g++` (`15.2.0`), `gdb` (`17.1`), `ltrace`, and `binutils` upgrades were installed.
3. **Verify Kernel & CPU Architecture (System Inspection):**
   - Checked `uname -r`, `uname`, `uname -a`, and `uname -s`.
     - Result: `Linux os-course 7.0.0-48-generic #48-Ubuntu SMP PREEMPT_DYNAMIC Wed Dec 2 13:43:35 UTC 2026 aarch64 GNU/Linux`.
4. **Inspect Live Process Anatomy via `/proc` (Kernel Pseudo-Filesystem Inspection):**
   - Retrieved the shell PID with `echo $$` (`8528`).
   - Read `/proc/$$/status` to inspect process state (`S (sleeping)`), parent PID (`8527`), memory footprint (`VmSize: 9624 kB`, `VmRSS: 5860 kB`), thread count (`1`), CPU affinity (`Cpus_allowed_list: 0`), and context switches (`215` voluntary, `142` nonvoluntary).
   - Read `/proc/$$/maps` to examine the virtual address space layout:
     - `/usr/bin/bash` segments (`r-xp` text/code, `r--p` read-only data, `rw-p` data)
     - `[heap]`, `libc.so.6`, `libtinfo.so.6.6`, `ld-linux-aarch64.so.1`, `[vvar]`, `[vdso]`, and `[stack]`
   - Listed `/proc/$$/fd` to verify open file descriptors (`0`, `1`, `2`, and `255`) all mapped to `/dev/pts/0`.
5. **Troubleshoot Terminal Environment (Shell Configuration):**
   - Encountered `'xterm-ghostty': unknown terminal type` when running `clear`, `man clear`, and `nano`.
   - Set `export TERM=xterm-256color` and persisted it in `~/.bashrc` using `nano ~/.bashrc`.
6. **Write & Compile C to Assembly (Compilation Pipeline):**
   - Created `test.c` with `nano test.c`.
   - Compiled to ARM64 assembly with `gcc -S test.c -o test.s` and read `test.s` to trace each C line to CPU instructions.
7. **Build Debuggable ELF Binary & Inspect Raw Output (Linking & Binary Formats):**
   - Compiled with debug symbols (`gcc -g test.c -o test`).
   - Printed the binary with `cat test` to see unreadable machine code alongside readable ELF metadata (`/lib/ld-linux-aarch64.so.1`, `printf`, `__libc_start_main`, `libc.so.6`, `"a + b = %d"`).
8. **Monitor Running Processes (Process Observability):**
   - Used `top` and `htop` to observe active user processes (`sshd-session`, `top`) and kernel threads (`systemd`, `kthreadd`, `kworker`, `kswapd0`) within the VM's `943.1 MiB` of RAM.
9. **Step Through Execution & Registers (Low-Level Debugging with GDB):**
   - Loaded `test` in `gdb test`, started at `main` (`start`), enabled `debuginfod`, and stepped line by line (`n`) while dumping CPU state (`info registers`).

## Key Concepts from the Lecture & Observed Trace

- **Process Memory Layout & Read-Only Text:**
  - The executable instructions live in the read-only text segment (`r-xp` in `/proc/$$/maps`) for security and caching.
    - Exception: JIT-compiled runtimes (e.g., JavaScript, Java) emit executable code at runtime on the heap.
- **Fetch, Decode, Execute & Program Counter (`pc`):**
  - The CPU reads the instruction address from `pc`, fetches the instruction into the instruction register, decodes it, executes it, and advances `pc` to the next instruction.
  - Because `aarch64` uses 4-byte fixed-width instructions, `pc` jumps by `8` bytes for lines compiling to 2 instructions (e.g., `mov` + `str`) and `16` bytes for lines compiling to 4 instructions (e.g., `ldr` + `ldr` + `add` + `str`).
- **Storing Values Back to Memory:**
  - Registers are fast and scarce; values needed later (like `c` before calling `printf`) are written back to the stack frame in memory (`str w0, [sp, 28]`).
- **Memory Hierarchy Latency (Lecture Reference):**
  - Registers: ~`1 ns`
  - L1 cache: ~`2 ns`
  - L2 cache: ~`7 ns`
  - L3 cache: ~`15 ns`
  - Main memory (RAM): ~`100 ns` (fetched in 64-byte bursts so nearby instructions hit CPU caches)
  - SSD: ~`150 µs`
  - HDD: ~`10 ms`

## Walkthrough

| 1. C Source & ARM64 Assembly (`test.c`, `test.s`) | 2. Raw ELF Binary (`cat test`) | 3. GDB Register Stepping (`gdb test`) |
| ----------------------------------------------------- | -------------------------------- | --------------------------------------- |
|                                                       |                                  |                                         |

### GDB Program Counter & Register Trace

| Stopped at C Line               | `pc` (Program Counter)     | `x0`  | `x1`             | `x30` (Link Register) | Notes                                                                              |
| ------------------------------- | ---------------------------- | ------- | ------------------ | ----------------------- | ---------------------------------------------------------------------------------- |
| `4: int a = 1;`               | `0xaaaaaaaa07b0 <main+8>`  | `0x1` | `0xfffffffff3c8` | `0xfffff7e02f1c`      | Entry to `main` body after prologue (`stp x29, x30, [sp, -32]!`)               |
| `5: int b = 2;`               | `0xaaaaaaaa07b8 <main+16>` | `0x1` | `0xfffffffff3c8` | `0xfffff7e02f1c`      | `a = 1` moved into `w0` and stored at `[sp, 20]` (`pc` +8 bytes)           |
| `6: int c = a + b;`           | `0xaaaaaaaa07c0 <main+24>` | `0x2` | `0xfffffffff3c8` | `0xfffff7e02f1c`      | `b = 2` moved into `w0` and stored at `[sp, 24]` (`pc` +8 bytes)           |
| `8: printf("a + b = %d", c);` | `0xaaaaaaaa07d0 <main+40>` | `0x3` | `0x1`            | `0xfffff7e02f1c`      | `c = a + b = 3` computed in `w0` and stored at `[sp, 28]` (`pc` +16 bytes) |
| `9: c++;`                     | `0xaaaaaaaa07e0 <main+56>` | `0x9` | `0xfffff7ffdc90` | `0xaaaaaaaa07e0`      | After `bl printf`; `x0 = 9` (characters printed in `"a + b = 3"`)            |

`sp` stayed at `0xfffffffff220` throughout `main`.

## Commands I Ran

### Host (macOS)

```bash
# 1. Install Multipass and launch an Ubuntu VM
brew install multipass
multipass launch --name os-course

# 2. Open an interactive shell in the VM
multipass shell os-course
```

### Inside the Linux VM (`ubuntu@os-course`)

```bash
# 1. Update apt and install compilation, tracing, and debugging tools
sudo apt update
sudo apt install -y build-essential gdb strace ltrace procps psmisc lsof binutils

# 2. Check kernel version and CPU architecture
uname -a

# 3. Inspect the current bash process in /proc
echo $$
cat /proc/$$/status
cat /proc/$$/maps
ls -l /proc/$$/fd

# 4. Fix Ghostty TERM mismatch inside Ubuntu (persisted in ~/.bashrc)
export TERM=xterm-256color
nano ~/.bashrc

# 5. Write C source and compile to ARM64 assembly
nano test.c
gcc -S test.c -o test.s
cat test.c
cat test.s

# 6. Compile with debug symbols and inspect the raw ELF binary
gcc -g test.c -o test
cat test

# 7. View active processes and memory usage
top
htop

# 8. Step through execution and inspect CPU registers in GDB
gdb test
# (gdb) start
# (gdb) info registers
# (gdb) n
# (gdb) info registers
# ... repeat n / info registers through line 9 (c++)
# (gdb) q
```
