| check | result | detail |
|---|:-:|---|
| tiling: 2 windows | PASS | layout {'layout': 'splith', 'children': ['none', 'splitv']}; shot tile-2.png |
| tiling: 3 windows | PASS | layout {'layout': 'splith', 'children': ['none', 'splitv']}; shot tile-3.png |
| tiling: 5 windows | PASS | layout {'layout': 'splith', 'children': ['none', 'splitv']}; shot tile-5.png |
| tiling: after closing the master | PASS | layout {'layout': 'splith', 'children': ['none', 'splitv']}; shot tile-master-closed.png |
| tiling: launcher + control center open | PASS | layout None; shot tile-floats.png |
| tiling: tabbed layout (asked) | FAIL | layout {'layout': 'splith', 'children': ['none', 'splitv']}; shot tile-tabbed.png |
| launcher closes on focus change | FAIL | opened=True; shot launcher-after-focus.png |
| open terminal (foot) | 36946 ms | launch to window in the tree |
| open files (thunar) | 1493 ms | launch to window in the tree |
| open browser (firefox) | 35439 ms | launch to window in the tree |
| open settings | 480 ms | launch to window in the tree |
| open notes | 936 ms | launch to window in the tree |
| open control center | 695 ms | launch to window in the tree |

Idle:
```
%Cpu(s):  0.9 us,  1.0 sy,  0.0 ni, 97.9 id,  0.0 wa,  0.0 hi,  0.2 si,  0.0 st 
%Cpu(s):  0.9 us,  2.1 sy,  0.0 ni, 96.7 id,  0.0 wa,  0.0 hi,  0.3 si,  0.0 st 
    974 osaima    20   0 1059740 192940  42588 S  19.3   3.2   0:30.62 python
   7002 osaima    20   0    7788   5124   3052 R   9.6   0.1   0:00.02 top
   7004 osaima    20   0   15788  11888   6656 S   9.6   0.2   0:00.02 python3
   1077 osaima    20   0 1247252  48832  39520 S   4.8   0.8   0:03.21 waybar
   1521 osaima    20   0 1041232  23844  15856 S   4.8   0.4   0:01.05 osaima-+
      1 root      20   0   17068  12448   9196 S   0.0   0.2   0:02.67 systemd
      2 root      20   0       0      0      0 S   0.0   0.0   0:00.16 kthreadd
Mem:            5890        1059        3048          70        2071        4830

```
