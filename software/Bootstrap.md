# Aux I/O Bootstrap Instructions

Ensure that MQ = 0 before running, start at 020
This can be done by triggering the normal RESET and then I/O RESET
Used to load the SAV loader into 017730

```
000017: 017726
000020: 754000      CLA/CLC
000021: 700341      KSFA
000022: 600021      JMP 000021
000023: 742010		RTL
000024: 742010		RTL
000025: 742010		RTL
000026: 700342      KRBA
000027: 740400      SNL
000030: 600021      JMP 000021
000031: 060017      DAC I 000017
000032: 600020      JMP 000020
```

Once loading is complete, start at 017730. The SAV loader can be used multiple times unless overwritten
