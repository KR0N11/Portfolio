# Runs the real CLI in a real terminal, presses y four seconds after it asks, keeps every byte with its time.
import pty,os,time,select,json,sys,struct,fcntl,termios
cols,rows=66,60; pid,fd=pty.fork()
if pid==0:
    e={k:v for k,v in os.environ.items() if k in("HOME","PATH","LANG")}; e.update(TERM="xterm-256color",COLORTERM="truecolor",COLUMNS=str(cols),LINES=str(rows),SENTINEL_LLM_PROVIDER="deterministic",SENTINEL_TELEMETRY_MODE="replay"); os.execve(sys.argv[1],["sentinel","triage","--incident","inc-007-kafka-lag"],e)
fcntl.ioctl(fd,termios.TIOCSWINSZ,struct.pack("HHHH",rows,cols,0,0)); t0=time.time(); ev=[]; asked=sent=None; buf=b""
while time.time()-t0<60:
    r,_,_=select.select([fd],[],[],.05); now=time.time()-t0
    if r:
        try: d=os.read(fd,65536)
        except OSError: break
        if not d: break
        ev.append([now,d.decode("utf8","replace")]); buf+=d
        if asked is None and b"Approve this action?" in buf: asked=now
    if asked and not sent and now-asked>4: os.write(fd,b"y\n"); sent=now
json.dump(dict(cols=cols,rows=rows,asked=asked,sent=sent,events=ev),open(sys.argv[2],"w")); print("asked",asked,"answered",sent,"events",len(ev),"end",ev[-1][0], "exit", os.waitpid(pid,0)[1])
