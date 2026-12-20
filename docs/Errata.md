# RDP-9 Board Set Errata

## Revision A

### RDP-9A-FPR-0

#### Issue:
Pins 3 and 5 of U1 are incorrectly connected. This causes the incorrect value to be read from the switch register

#### Solution:
Cut the connection between pin 3 and 5 of U1. Run a bodge wire between U1-3 and J1-9

### RDP-9A-ALU-0

#### Issue:
Pins 11, 12, and 13 of U39 are connected to the wrong net. This will cause the LINK register to always be '1'

#### Solution:
Lift pins U39-11, U39-12, and U39-13 so they do not make contact with the board

### RDP-9A-TTC-0

#### Issue:
EMIR is lacking full address decoding. Right now only SUBDEV1 is being used to decode EMIR pending. PULSE1 should also be included
