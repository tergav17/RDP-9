# Papertape / RB Disk Interface Notes

## Z80 Address Space:

```
Read:
    0x: I/O Data Read
        00: Bus Contents 0
        01: Bus Contents 1
        02: Bus Contents 2
        04: DMA Input 0
        05: DMA Input 1
        06: DMA Input 2
    1x: Bus Address Input
        0b: Pulse 0
        1b: Pulse 1
        2b: Pulse 2
        3b: Subdev 0
        4b: Subdev 1
        5b: Address 07x
        6b: Address 0x1
        7b: READ-IN
    2x: Transaction State
        0b:
        1b:
        2b:
        3b:
        4b:
        5b:
        6b:
        7b:
    3x:
    4x:
    5x:
    6x:
    7x:

Write:
    0x: I/O Write
        0x00: IOT Output 0
        0x01: IOT Output 1
        0x02: IOT Output 2 (Bit 7 controls EXTERN)
        0x08: DMA Output 0
        0x09: DMA Output 1
        0x0A: DMA Output 2
        0x0C: DMA Address 0
        0x0D: DMA Address 1
    1x: Device Flags
        0b: PTR Flag
        1b: PTP Flag
        2b: RB Flag
        3b: ?? Flag
        4b: PTR Tape
        5b: PTP Tape
        6b:
        7b:
    2x: Transaction Control
        0b: READ-IN Next
        1b: READ-IN Done
        2b: IOT Done
        3b: DMA Read Set
        4b: DMA Write Set
        5b:
        6b:
        7b:


```
