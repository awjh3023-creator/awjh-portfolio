#!/bin/zsh
set -u

PROJECT_ROOT="${0:A:h:h}"
cd -- "${PROJECT_ROOT}" || exit 1
PROJECT_PORT=4183
PROJECT_SERVER_PID=''
PROJECT_REAL_CHAT=0
PROJECT_PREVIEW_ARGS=()

pause_before_exit() {
  if [[ -t 0 ]]; then
    read -r "PROJECT_REPLY?按回车键关闭窗口…"
  fi
}

while (( $# )); do
  case "$1" in
    --port)
      if (( $# < 2 )); then
        echo '--port 需要一个端口号（1–65535）。'
        pause_before_exit
        exit 1
      fi
      PROJECT_PORT="$2"
      shift 2
      ;;
    --port=*)
      PROJECT_PORT="${1#--port=}"
      shift
      ;;
    *)
      [[ "$1" == '--real-chat' ]] && PROJECT_REAL_CHAT=1
      PROJECT_PREVIEW_ARGS+=("$1")
      shift
      ;;
  esac
done

if [[ "${PROJECT_PORT}" != <1-65535> ]]; then
  echo '端口号必须是 1–65535 之间的整数。'
  pause_before_exit
  exit 1
fi
PROJECT_PORT=$(( 10#${PROJECT_PORT} ))
PROJECT_URL="http://127.0.0.1:${PROJECT_PORT}/"

if command -v python3 >/dev/null 2>&1; then
  PROJECT_PYTHON="$(command -v python3)"
elif [[ -x /usr/bin/python3 ]]; then
  PROJECT_PYTHON='/usr/bin/python3'
else
  echo '未找到 Python 3。请安装 Python 3.10 或更高版本。'
  pause_before_exit
  exit 1
fi

if ! "${PROJECT_PYTHON}" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'; then
  echo '本地预览需要 Python 3.10 或更高版本。'
  pause_before_exit
  exit 1
fi

if ! "${PROJECT_PYTHON}" -c 'import socket, sys; s=socket.socket(); s.bind(("127.0.0.1", int(sys.argv[1]))); s.close()' "${PROJECT_PORT}" 2>/dev/null; then
  echo "端口 ${PROJECT_PORT} 已被占用；请关闭已有预览后重试。"
  echo '本启动器不会结束占用端口的进程。'
  pause_before_exit
  exit 1
fi

if (( PROJECT_REAL_CHAT )); then
  echo '真实问答已开启：提交问题会转发到 awjh.design 的线上 AI 服务，可能产生模型费用。'
else
  echo '本地 UI 预览：Dify 已禁用，提问只显示本地禁用提示。'
fi

"${PROJECT_PYTHON}" -B 工具/preview.py --port "${PROJECT_PORT}" "${PROJECT_PREVIEW_ARGS[@]}" &
PROJECT_SERVER_PID=$!

cleanup_project_server() {
  if [[ -n "${PROJECT_SERVER_PID}" ]] && kill -0 "${PROJECT_SERVER_PID}" >/dev/null 2>&1; then
    kill "${PROJECT_SERVER_PID}" >/dev/null 2>&1
  fi
}
trap cleanup_project_server EXIT INT TERM

sleep 1
if ! kill -0 "${PROJECT_SERVER_PID}" >/dev/null 2>&1; then
  echo '启动失败。请检查上方错误；端口可能在启动时被其他程序占用。'
  PROJECT_SERVER_PID=''
  pause_before_exit
  exit 1
fi

open "${PROJECT_URL}"
echo "预览已启动：${PROJECT_URL}"
echo '停止预览：在此终端窗口按 Control + C。'
wait "${PROJECT_SERVER_PID}"
PROJECT_RESULT=$?
PROJECT_SERVER_PID=''
exit "${PROJECT_RESULT}"
