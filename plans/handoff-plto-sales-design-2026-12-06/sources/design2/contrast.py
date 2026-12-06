import sys
def lin(c):
    c/=255
    return c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
def lum(h):
    h=h.lstrip('#')
    if len(h)==3: h=''.join(x*2 for x in h)
    r,g,b=[int(h[i:i+2],16) for i in (0,2,4)]
    return 0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b)
def ratio(a,b):
    la,lb=lum(a),lum(b)
    if la<lb: la,lb=lb,la
    return (la+0.05)/(lb+0.05)
if __name__=='__main__':
    pairs=[l.split() for l in sys.stdin.read().strip().splitlines() if l.strip() and not l.startswith('//')]
    for p in pairs:
        fg,bg=p[0],p[1]; label=' '.join(p[2:])
        r=ratio(fg,bg)
        print(f'{r:5.2f}  {"AA " if r>=4.5 else ("AAL" if r>=3 else "FAIL")}  {fg} on {bg}  {label}')
