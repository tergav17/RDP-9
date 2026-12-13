/*
 * cpu.js
 *
 * RDP-9 emulation backend
 */
 
 
// Optional breakpoints
var breakpoint_addr = -1; 
var breakmem_addr = -1;
var breakmem_val = -1;
var enableUcTrace = true;
var doTrace = false;

/*
 * Current CPU state
 *
 * Values with the "r_" prefix are latched and should ONLY be updated in the latch() function
 * Values with the "s_" prefix are signals and should be used as temporary signals
 */
cpu_state = {
	r_core: [],				// Core Memory
	
	// Registers
	r_reg_ac: 0,			// Accumulator
	r_reg_mb: 0,			// Memory buffer
	r_reg_mq: 0,			// Multipler Quotient
	r_reg_pc: 0,			// Program Counter
	r_reg_ma: 0,			// Memory Address
	r_reg_ir: 0,			// Instruction Register
	r_reg_ob: 0,			// Operator Buffer
	r_reg_step: 0,			// Step Counter
	r_reg_wrtbk: 0,			// Writeback Register
	
	// ALU stuff
	s_next_link: 0,

	// Flags
	r_reg_link: 0,			// Link flag register
	r_reg_link_init: 0,		// EAE link init
	r_reg_link_ac_sign: 0,	// EAE AC sign
	r_reg_step_zero: 0,		// SC = Zero flag
	r_flag_ex: 0,			// Extended memory flag register
	r_reg_zero: 0,			// OB = Zero flag
	r_reg_sign: 0,			// OB = Sign flag
	r_reg_skip: 0,			// OPR skip condition on last OB
	r_reg_maai: 0,			// MA auto index
	r_reg_iskp: 0,			// IOT skip flag
	r_reg_iwat: 0,			// IOT wait flag
	
	// Front panel signals
	s_halt_indicator: 0,
	
	// IO stuff
	s_iot_extrn: 0,
	s_iot_skip: 0,
	s_iot_wait: 0,
	
	// Switch Registers
	s_switch_data: 017637,
	
	// System buses
	s_data_bus: 0,
	s_addr_bus: 0,
	s_ucode_input: 0,
	s_device_bus: 0,
	
	// Microcode
	r_state: [0, 0, 0, 0, 0],
	s_ctrl: [0, 0, 0, 0, 0],
	
	// Front panel stuff
	r_front_panel: 0,
	front_panel_state: 0,
	front_panel_ctrl: {
		halt_step: 0,
		cont: 0,
		go_to: 0,
		exam: 0,
		exam_next: 0,
		dept: 0,
		dept_next: 0,
		read_in: 0,
		xct: 0
	}
};
 
// CPU memory init
cpu_state.r_core = new Array(4 * 8192).fill(0); // Allocate space for core memory

//cpu_state.r_core[0] = 0200040;  // LAC 040
//cpu_state.r_core[1] = 0740010;	// RAL
//cpu_state.r_core[2] = 0740100;  // SMA
//cpu_state.r_core[3] = 0600001;	// JMP 001
//cpu_state.r_core[4] = 0600000;	// JMP 000

/*
cpu_state.r_core[0] = 0200040;	// LAC 040
cpu_state.r_core[1] = 0652000;	// LMQ
cpu_state.r_core[2] = 0640004;	// CMQ
cpu_state.r_core[3] = 0750000;	// CLA
cpu_state.r_core[4] = 0640002;	// OMQ
cpu_state.r_core[5] = 0650000;	// CLQ
cpu_state.r_core[6] = 0664000;  // GSM
cpu_state.r_core[7] = 0644000;  // ABS
cpu_state.r_core[8] = 0600010;	// JMP 010

cpu_state.r_core[040] = 0123456;
*/

/*
// EAE test set
cpu_state.r_core[0] = 0200041;	// LAC 041
cpu_state.r_core[1] = 0652000;	// LMQ
cpu_state.r_core[2] = 0200040;	// LAC 040
cpu_state.r_core[3] = 0744000;	// CLL
cpu_state.r_core[4] = 0640401;  // NORM
cpu_state.r_core[5] = 0600005;  // JMP 005

cpu_state.r_core[040] = 0200000;
cpu_state.r_core[041] = 0000001;
*/

cpu_state.r_core[0] = 0760067;	// LAW 067
cpu_state.r_core[1] = 0700446;	// TLSA
cpu_state.r_core[2] = 0750000;	// CLA
cpu_state.r_core[3] = 0700341;	// KSFA 
cpu_state.r_core[4] = 0600003;	// JMP 003
cpu_state.r_core[5] = 0700352;	// KRBA
cpu_state.r_core[6] = 0340020;	// TAD 020
cpu_state.r_core[7] = 0040020;  // DAC 020
cpu_state.r_core[8] = 0600003;  // JMP 003

cpu_state.r_core[010000] = 0610100;	// JMP 010100
cpu_state.r_core[010001] = 0000000;	// SEND_CHAR
cpu_state.r_core[010002] = 0700441; // TSFA
cpu_state.r_core[010003] = 0610002; // JMP 010002
cpu_state.r_core[010004] = 0700446; // TLSA
cpu_state.r_core[010005] = 0742020; // RTR
cpu_state.r_core[010006] = 0742020; // RTR
cpu_state.r_core[010007] = 0742020; // RTR
cpu_state.r_core[010010] = 0630001; // JMP I 010001

cpu_state.r_core[010020] = 0000000; // RECV_CHAR
cpu_state.r_core[010021] = 0742010; // RTL
cpu_state.r_core[010022] = 0742010; // RTL
cpu_state.r_core[010023] = 0742010; // RTL
cpu_state.r_core[010024] = 0700341; // KSFA
cpu_state.r_core[010025] = 0610024; // JMP 010024
cpu_state.r_core[010026] = 0700342; // KRBA
cpu_state.r_core[010027] = 0630020; // JMP I 010020

cpu_state.r_core[010040] = 0000000; // SEND_WORD
cpu_state.r_core[010041] = 0110001; // JMS SEND_CHAR
cpu_state.r_core[010042] = 0110001; // JMS SEND_CHAR
cpu_state.r_core[010043] = 0110001; // JMS SEND_CHAR
cpu_state.r_core[010044] = 0630040; // JMP I 010040

cpu_state.r_core[010050] = 0000000; // RECV_WORD
cpu_state.r_core[010051] = 0754000; // CLA
cpu_state.r_core[010052] = 0110020; // JMS RECV_CHAR
cpu_state.r_core[010053] = 0110020; // JMS RECV_CHAR
cpu_state.r_core[010054] = 0110020; // JMS RECV_CHAR
cpu_state.r_core[010055] = 0630050; // JMP I 010050

cpu_state.r_core[010100] = 0754000;	// CLA
cpu_state.r_core[010101] = 0700446;	// TLSA
cpu_state.r_core[010102] = 0760001; // LAW 01
cpu_state.r_core[010103] = 0110001; // JMS SEND_CHAR
cpu_state.r_core[010104] = 0210200; // LAC 010200
cpu_state.r_core[010105] = 0110040; // JMS SEND_WORD
cpu_state.r_core[010106] = -64 & 0777777; // LAW -64
cpu_state.r_core[010107] = 0040020; // DAC 000020
cpu_state.r_core[010110] = 0110040; // JMS SEND_WORD
cpu_state.r_core[010111] = 0610121; // JMP 010121

cpu_state.r_core[010120] = 0110001; // JMS SEND_CHAR
cpu_state.r_core[010121] = 0110050; // JMS RECV_WORD
cpu_state.r_core[010122] = 0060017; // DAC I 017
cpu_state.r_core[010123] = 0440020; // ISZ 000020
cpu_state.r_core[010124] = 0610120; // JMP 010120
cpu_state.r_core[010125] = 0740040; // HLT

cpu_state.r_core[010200] = 0x18000; // Disk Address
cpu_state.r_core[000020] = 0		// Word counter
cpu_state.r_core[017] = 000300-1	// Pointer

// RB test
/*
cpu_state.r_core[0] = 0200040;	// LAC 040
cpu_state.r_core[1] = 0707124;	// DSLW
cpu_state.r_core[2] = 0200041;	// LAC 041
cpu_state.r_core[3] = 0707142;	// DSLM
cpu_state.r_core[4] = 0200042;	// LAC 042
cpu_state.r_core[5] = 0707104;	// DSLD
cpu_state.r_core[6] = 0200043;	// LAC 043
cpu_state.r_core[7] = 0707144;	// DSLS
cpu_state.r_core[8] = 0600010;  // JMP 010
*/

// Word count
cpu_state.r_core[040] = (0 - 64) & 0777777;
// Memory address
cpu_state.r_core[041] = 0000100;
// Track / sector
cpu_state.r_core[042] = 0204161;
// Status
cpu_state.r_core[043] = 0002000;

/*
// Simple tape read in program
cpu_state.r_core[0] = 0700144;	// RSB			Set reader to binary mode and clear buffer
cpu_state.r_core[1] = 0700101;	// RSF			Check reader flag
cpu_state.r_core[2] = 0600001;	// JMP 0001		Jump back to the previous instruction if not set
cpu_state.r_core[3] = 0700112;	// RRB			Clear AC, read buffer, clear flag
cpu_state.r_core[4] = 0060010;	// DEP I 0010	Increment pointer and deposit AC
cpu_state.r_core[5] = 0600000;	// JMP 0000		Prepare to read another word 
cpu_state.r_core[010] = 0000021; // Pointer location
*/

// Clock DRQ test
/*
cpu_state.r_core[0] = 0700044;	// CLON
cpu_state.r_core[1] = 0600001;	// JMP 0001
*/

//cpu_state.r_core[040] = 0000001;


/*
cpu_state.r_core[0] = 0200040;	// LAC 040
cpu_state.r_core[1] = 0220040;	// LAC I 040
cpu_state.r_core[2] = 0220010;	// LAC I 010
cpu_state.r_core[3] = 0220010;	// LAC I 010
cpu_state.r_core[4] = 0100030;	// JMS 030
cpu_state.r_core[030] = 0111111;
cpu_state.r_core[031] = 0200030;	// LAC 030

cpu_state.r_core[010] = 040;
cpu_state.r_core[040] = 0123;
cpu_state.r_core[041] = 0124;
cpu_state.r_core[042] = 0125;
cpu_state.r_core[0123] = 0321;

*/

// SAV loader @ 017730
cpu_state.r_core[017730] = 0617747;	// JMP 017747
cpu_state.r_core[017731] = 0000000;	// READ_BYTE
cpu_state.r_core[017732] = 0700341;	// KSFA
cpu_state.r_core[017733] = 0617732;	// JMP 017732
cpu_state.r_core[017734] = 0742010; // RTL
cpu_state.r_core[017735] = 0742010; // RTL
cpu_state.r_core[017736] = 0742010; // RTL
cpu_state.r_core[017737] = 0700342;	// KRBA
cpu_state.r_core[017740] = 0637731; // JMP I 017731
cpu_state.r_core[017741] = 0000000; // READ_WORD
cpu_state.r_core[017742] = 0754000; // CLA/CLC
cpu_state.r_core[017743] = 0117731; // JMS 017731
cpu_state.r_core[017744] = 0117731; // JMS 017731
cpu_state.r_core[017745] = 0117731; // JMS 017731
cpu_state.r_core[017746] = 0637741; // JMP I 017741
cpu_state.r_core[017747] = 0650000; // CLQ
cpu_state.r_core[017750] = 0117741; // JMS 017741
cpu_state.r_core[017751] = 0057727; // DAC 017727
cpu_state.r_core[017752] = 0117741; // JMS 017741
cpu_state.r_core[017753] = 0077727; // DAC I 017727
cpu_state.r_core[017754] = 0457727; // ISZ 017727
cpu_state.r_core[017755] = 0740000; // NOP
cpu_state.r_core[017756] = 0617752; // JMP 017752

// RIM loader @ 017763
cpu_state.r_core[017763] = 0700101;
cpu_state.r_core[017764] = 0617763;
cpu_state.r_core[017765] = 0700112;
cpu_state.r_core[017766] = 0700144;
cpu_state.r_core[017767] = 0637762;
cpu_state.r_core[017770] = 0700144;
cpu_state.r_core[017771] = 0117762;
cpu_state.r_core[017772] = 0057775;
cpu_state.r_core[017773] = 0417775;
cpu_state.r_core[017774] = 0117762;
cpu_state.r_core[017775] = 0000000;
cpu_state.r_core[017776] = 0617771;
cpu_state.r_core[017777] = 0740040;

//cpu_state.r_core[0] = 0340002;
//cpu_state.r_core[1] = 0600000;
//cpu_state.r_core[2] = 0000001;

/*
 * Takes the currently propagated micro-instruction and updates all registers
 * 
 * Final part of micro-instruction execution
 */
function latch(cpu, devices) {
	
	// Set the front panel register
	// On the real system, this will be done 60 times a second
	cpu.r_front_panel = cpu.front_panel_state & 0x0F;
	
	// Update main registers
	let latch_select = cpu.r_state[1];
	let address_register_mode = getbit(cpu.r_state[2], 5, 2);
	let constant_value = getbit(cpu.r_state[2], 7, 1);
	
	let extended_mode = 0;
	if (address_register_mode == ADDR_REG_MODE_EXT_ON) {
		extended_mode = 1;
	} else if (address_register_mode == ADDR_REG_MODE_EXT_FLAG || address_register_mode == ADDR_REG_MODE_FORCE_ZERO) {
		extended_mode = devices.sysflag.r_flag_memm;
	}
	
	// IR register
	if (getbit(latch_select, BUS_LATCH_IR, 1)) {
		
		cpu.r_reg_ir = bus(cpu.s_data_bus)
		
		// Breakpoint stuff
		if (cpu.r_state[5]) {
			
			// Log operation
			logValue("L: " + cpu.r_reg_link + " MM: " + device_states.sysflag.r_flag_memm + " RS: " + device_states.sysflag.r_flag_rest_pending + " EM: " + device_states.sysflag.r_flag_emir_pending + " AC: " + oct18(cpu.r_reg_ac) + " MQ: " + oct18(cpu.r_reg_mq) + " SC: " + oct18(cpu.r_reg_step) + " ISR: " + disassemble(cpu.r_reg_ir, cpu.s_addr_bus));
			
			if (cpu.s_addr_bus == breakpoint_addr) {
				cpu.front_panel_ctrl.halt_step = 100;
				cpu_state.front_panel_state = 1;
				console.log("Hit breakpoint");
			}
		}
	
		if ((cpu.r_reg_ir & 0760000) == 0640000) {
			//console.log("EAE Instruction: " + cpu.r_reg_ir.toString(8));
		}
	}
	
	// MA register
	if (getbit(latch_select, BUS_LATCH_MA, 1)) {
		if (extended_mode) {
			cpu.r_reg_ma = getbit(bus(cpu.s_data_bus), 0, 15);
		} else {
			cpu.r_reg_ma = cpu.r_reg_pc & 060000;
			cpu.r_reg_ma |= getbit(bus(cpu.s_data_bus), 0, 13);
		}
		cpu.r_reg_maai = (
			(getbit(cpu.r_reg_ma, 0, 13) & ~07) == 010
		) ? 1 : 0;
	}
	
	// PC register
	if (getbit(latch_select, BUS_LATCH_PC, 1)) {
		if (extended_mode) {
			cpu.r_reg_pc = getbit(bus(cpu.s_data_bus), 0, 15);
		} else {
			cpu.r_reg_pc &= 060000;
			cpu.r_reg_pc |= getbit(bus(cpu.s_data_bus), 0, 13);
		}
	}
	
	// AC register
	if (getbit(latch_select, BUS_LATCH_AC, 1)) {
		cpu.r_reg_ac = bus(cpu.s_data_bus)
	}
	
	// STEP register
	if (getbit(latch_select, BUS_LATCH_STEP, 1)) {
		if (constant_value) {
			cpu.r_reg_step = (cpu.r_reg_step + 1) & 077;
		} else {
			cpu.r_reg_step = bus(cpu.s_data_bus) & 077;
		}
		cpu.r_reg_step_zero = cpu.r_reg_step ? 0 : 1;
	}
	
	// MQ register
	if (getbit(latch_select, BUS_LATCH_MQ, 1)) {
		cpu.r_reg_mq = bus(cpu.s_data_bus);
	}
	
	// MB register
	if (getbit(latch_select, BUS_LATCH_MB, 1)) {
		cpu.r_reg_mb = bus(cpu.s_data_bus);
		cpu.r_reg_iskp = cpu.s_iot_skip;
		
		if (constant_value) {
			cpu.r_reg_link_ac_sign = cpu.r_reg_link_init;
			cpu.r_reg_link_init = bus(cpu.s_next_link) & getbit(bus(cpu.s_data_bus), 17, 1);
			//console.log("OB: " + cpu.r_reg_ob);
			//console.log("Next link: " + cpu.s_next_link);
			//console.log("Link init is now: " + cpu.r_reg_link_init);

		}
	}
	
	// Write to core
	if (getbit(latch_select, BUS_LATCH_CORE, 1)) {
		cpu.r_core[bus(cpu.s_addr_bus)] = bus(cpu.s_data_bus);
		
		if (breakmem_addr == cpu.s_addr_bus) {
			if (breakmem_val == -1 || breakmem_val == cpu.s_data_bus) {
				cpu.front_panel_ctrl.halt_step = 100;
				cpu_state.front_panel_state = 1;
				console.log("Hit breakmem");
			}
			//simDumpLog()
		}
	}
	
	// Write to writeback
	if (getbit(cpu.r_state[3], BUS_LATCH_WRTBK, 1)) {
		cpu.r_reg_wrtbk = bus(cpu.s_data_bus);
	}
	
	// ALU registers
	let alu_ctrl = cpu.r_state[4];
	cpu.r_reg_skip = (
		((cpu.r_reg_zero && getbit(cpu.r_reg_ir, 7, 1)) ||
		(cpu.r_reg_sign && getbit(cpu.r_reg_ir, 6, 1)) || 
		(cpu.r_reg_link && getbit(cpu.r_reg_ir, 8, 1))) 
		!= getbit(cpu.r_reg_ir, 9, 1)
	) ? 1 : 0;
	//console.log("Update skip to " + cpu.r_reg_skip + ", Zero: " + cpu.r_reg_zero + ", Sign: " + cpu.r_reg_sign + ", Link: " + cpu.r_reg_link);
	if (getbit(alu_ctrl, ALU_LATCH_OB, 1)) {
		cpu.r_reg_ob = bus(cpu.s_data_bus);
		cpu.r_reg_zero = cpu.r_reg_ob ? 0 : 1;
		cpu.r_reg_sign = getbit(cpu.r_reg_ob, 17, 1);
		cpu.r_reg_link = bus(cpu.s_next_link);
	}
	
	// Latch all of the I/O registers too
	io_latch(cpu, devices);
	
	// Unconditional latches
	cpu.r_reg_iwat = cpu.s_iot_wait;
	
	// We have successfully completed execution, latch in the next state
	cpu.r_state = cpu.s_ctrl;
	
}

/*
 * Propagates a new micro-instruction into the processor
 * All transient values will be updated, but no registers will change
 *
 * Nothing in this function should change the "true" state of the processor
 */
function propagate(cpu, devices) {
	
	// Step 0: Set all of the buses to floating
	// We want to make sure that they don't get asserted twice
	cpu.s_data_bus = -1;
	cpu.s_addr_bus = -1;
	cpu.s_alu_arith_out = -1;
	cpu.s_alu_shift_out = -1;
	cpu.s_device_bus = -1
	
	// Step 1: Get the microstate that the CPU will execute in the next cycle
	let decode_mode = getbit(cpu.r_state[0], 6, 2);
	let microcode_input = decode_mode << 11;
	switch (decode_mode) {
		case DECODE_MODE_SERVICE:
			let step = cpu.r_state[0] & 077
			microcode_input |= step;
			microcode_input |= cpu.r_reg_step_zero << 6;
			if (step >= 32) {
				if (step < 48) {
					// Put flags
					microcode_input |= cpu.r_reg_zero << 7;
					microcode_input |= cpu.r_reg_skip << 8;
					microcode_input |= devices.drq.r_drq << 9;
					microcode_input |= devices.r_interrupt_req << 10;
				} else {
					// Put lower instruction
					microcode_input |= getbit(cpu.r_reg_ir, 0, 3) << 7;
					microcode_input |= getbit(cpu.r_reg_ir, 12, 1) << 10;
				}
			} else {
				if (step < 16) {
					// Put front panel
					microcode_input |= cpu.r_front_panel << 7;
				} else {
					//console.log(cpu.r_reg_iskp);
					microcode_input |= devices.drq.r_req_dma << 7;
					microcode_input |= devices.drq.r_req_dev_chan << 8; 
					microcode_input |= cpu.r_reg_iskp << 9;
					microcode_input |= cpu.r_reg_iwat << 10;
				}
			}
			break;
		
		case DECODE_MODE_INSTRUCTION:
			microcode_input |= cpu.r_state[0] & 007
			microcode_input |= getbit(cpu.r_reg_ir, 3, 1) << 3;
			microcode_input |= getbit(cpu.r_reg_ir, 13, 5) << 4;
			microcode_input |= devices.sysflag.r_flag_rest_pending << 9; 
			microcode_input |= cpu.r_reg_maai << 10;
			break;
			
		case DECODE_MODE_OPERATE:
			microcode_input |= getbit(cpu.r_state[0], 0, 1);
			microcode_input |= getbit(cpu.r_reg_ir, 0, 6) << 1;
			microcode_input |= getbit(cpu.r_reg_ir, 10, 3) << 7;
			microcode_input |= cpu.r_reg_link << 10;
			break;
			
		case DECODE_MODE_EAE:
			microcode_input |= cpu.r_state[0] & 077;
			microcode_input |= cpu.r_reg_link << 6;
			if ((cpu.r_state[0] & 077) < 32) {
				microcode_input |= getbit(cpu.r_reg_ir, 6, 3) << 7;
				microcode_input |= cpu.r_reg_link_init << 10;
			} else {
				microcode_input |= getbit(cpu.r_reg_ir, 9, 3) << 7;
				microcode_input |= cpu.r_reg_link_ac_sign << 10;
			}
			break;
			
	}
	cpu.s_ucode_input = microcode_input;
	cpu.s_ctrl = decode(microcode_input);
	//console.log("Control word: " + cpu.s_ctrl[0].toString(2));
	
	cpu.s_halt_indicator = getbit(cpu.s_ctrl[2], HALT_INDICATE, 1);
	
	// Step 2: Do ALU related activites
	let alu_ctrl = cpu.r_state[4];
	let alu_op_select = getbit(alu_ctrl, ALU_OP_SELECT, 3);
	let alu_link_select = getbit(alu_ctrl, ALU_LINK_SELECT, 2);
	let alu_select_shifter = getbit(alu_ctrl, ALU_SELECT_SHIFTER, 1);
	let alu_select_ones = getbit(alu_ctrl, ALU_SELECT_ONES, 1);
	
	// ALU inputs
	let shift_input = cpu.r_reg_ob & 0777777;
	let arith_input_a = shift_input | (cpu.r_reg_link << 18);
	let arith_input_b = cpu.r_reg_mb & 0777777;
	
	// Perform arithmetic operations
	let arith_out = 0;
	let arith_link_out = 0;
	let arith_carry_out = 0;
	switch(alu_op_select & 07) {
		case ALU_CLEAR:
			
			// Do CLEAR
			arith_out = 0;
			break;
			
		case ALU_BMA:
		
			// Do B MINUS A
			arith_out = arith_input_b - arith_input_a;
			break;
			
		case ALU_AMB:
		
			// Do A MINUS B
			arith_out = arith_input_a - arith_input_b;
			
			break;
			
		case ALU_ADD:
		
			// Do A ADD B
			arith_out = arith_input_a + arith_input_b;
			break;
			
		case ALU_XOR:
		
			// Do A XOR B
			arith_out = arith_input_a ^ arith_input_b;
			break;
			
		case ALU_OR:
		
			// Do A OR B
			arith_out = arith_input_a | arith_input_b;
			break;
			
		case ALU_AND:
		
			// Do A AND B
			arith_out = arith_input_a & arith_input_b;
			break;
			
		case ALU_PRESET:
		
			// Do PRESET
			arith_out = 01777777;
			break;
	}
	
	// Common arith carry out logic
	arith_carry_out = getbit(arith_out, 18, 1);

	// 1's mode
	if (alu_select_ones) {
		arith_carry_out ^= cpu.r_reg_link;
		
		if (arith_carry_out || getbit(alu_op_select, 2, 1)) {
			arith_out++;
			arith_out &= 0777777;
		}
		
		arith_link_out = (
			(!getbit(arith_input_a, 17, 1) != getbit(arith_input_b, 17, 1)) &&
			(getbit(arith_out, 17, 1) != getbit(arith_input_a, 17, 1))
		) ? 1 : 0;
		arith_link_out |= cpu.r_reg_link
	} else {
		arith_link_out = arith_carry_out;
	}
	arith_out &= 0777777;
	
	// Perform shift operations
	let shift_out = 0;
	let shift_link_out = 0;
	switch(alu_op_select & 03) {
		case ALU_SHIFT_RAR:
		
			// Do RAR
			shift_link_out = getbit(shift_input, 0, 1);
			shift_out = (shift_input >> 1) | (cpu.r_reg_link << 17);
			
			break;
			
		case ALU_SHIFT_RAL:
		
			// Do RAL
			shift_link_out = getbit(shift_input, 17, 1);
			shift_out = (shift_input << 1) | (cpu.r_reg_link);
			
			break;
			
		case ALU_SHIFT_RTR:
		
			// Do RTR
			shift_link_out = getbit(shift_input, 1, 1);
			shift_out = (shift_input >> 2) | (cpu.r_reg_link << 16) | (getbit(shift_input, 0, 1) << 17);
		
			break;
		
		case ALU_SHIFT_RTL:
		
			// Do RTL
			shift_link_out = getbit(shift_input, 16, 1);
			shift_out = (shift_input << 2) | (cpu.r_reg_link << 1) | getbit(shift_input, 17, 1);
			
			break;
	}
	shift_out &= 0777777;
	
	// Get next link
	switch(alu_link_select) {
		case ALU_LINK_KEEP:
			cpu.s_next_link = cpu.r_reg_link;
			break;
			
		case ALU_LINK_COMP:
			cpu.s_next_link = !cpu.r_reg_link ? 1 : 0;
			break;
			
		case ALU_LINK_ARITH:
			cpu.s_next_link = arith_link_out;
			break;
			
		case ALU_LINK_SHIFT:
			cpu.s_next_link = shift_link_out;
			break;
	}

	
	// Step 3: Propagate registers onto their proper buses
	
	let address_register_mode = getbit(cpu.r_state[2], 5, 2);
	let page_zero_addressing = (address_register_mode == ADDR_REG_MODE_FORCE_ZERO) ? 1 : 0;
	
	// Get the address bus
	let pc_ma_switch = getbit(cpu.r_state[2], 3, 1);
	if (pc_ma_switch == ADDR_SELECT_PC) {
		cpu.s_addr_bus = assert(cpu.s_addr_bus, cpu.r_reg_pc);
	} else {
		cpu.s_addr_bus = assert(cpu.s_addr_bus, cpu.r_reg_ma);
	}
	if (page_zero_addressing) {
		// When we are in page zero addressing, the top 2 bits of the address should be zeroed
		cpu.s_addr_bus &= 017777;
	}
	
	// Propagate IO
	io_propagate(cpu, devices);
	
	// Get the data bus
	let data_bus_select = getbit(cpu.r_state[2], 0, 3)
	let constant_value = getbit(cpu.r_state[2], 7, 1);
	switch (data_bus_select) {
			
		case BUS_SELECT_AC:
			cpu.s_data_bus = assert(cpu.s_data_bus, cpu.r_reg_ac);
			break;
			
		case BUS_SELECT_STEP:
			cpu.s_data_bus = assert(cpu.s_data_bus, cpu.r_reg_step) & 077;
			break;
			
		case BUS_SELECT_MQ:
			cpu.s_data_bus = assert(cpu.s_data_bus, cpu.r_reg_mq);
			break;
			
		case BUS_SELECT_CROSS:
			cpu.s_data_bus = assert(cpu.s_data_bus, ((bus(cpu.s_addr_bus) + constant_value) & 017777));
			cpu.s_data_bus |= bus(cpu.s_addr_bus) & 060000;
			cpu.s_data_bus |= cpu.r_reg_link << 17;
			cpu.s_data_bus |= devices.sysflag.r_flag_memm << 16;
			break;
			
		case BUS_SELECT_ALU:
			if (alu_select_shifter) {
				cpu.s_data_bus = assert(cpu.s_data_bus, shift_out);
			} else {
				cpu.s_data_bus = assert(cpu.s_data_bus, arith_out);
				
				// Special provision for ORing any result with 020 if needed
				if (constant_value) {
					cpu.s_data_bus |= 020;
				}
			}
			break;
			
		case BUS_SELECT_CORE:
			cpu.s_data_bus = assert(cpu.s_data_bus, cpu.r_core[bus(cpu.s_addr_bus)]);
			break;
			
		case BUS_SELECT_SWR:
			cpu.s_data_bus = assert(cpu.s_data_bus, cpu.s_switch_data);
			break;
			
		case BUS_SELECT_EXTERNAL:
			if (cpu.s_iot_extrn) {
				cpu.s_data_bus = assert(cpu.s_data_bus, cpu.s_device_bus);
			} else {
				cpu.s_data_bus = assert(cpu.s_data_bus, cpu.r_reg_wrtbk);
			}
			//console.log("Read " + oct18(cpu.s_data_bus) + " from source " + cpu.s_iot_extrn);
			break;
	
		default:
			console.log("WARNING: Bad data bus select");
			break;
	}
	
	// Get the ALU operation bus
	cpu.s_alu_ctrl_word = cpu.r_state[4];
	
}

// Decode modes
const DECODE_MODE_SERVICE = 0;
const DECODE_MODE_INSTRUCTION = 1;
const DECODE_MODE_OPERATE = 2;
const DECODE_MODE_EAE = 3;

// Bus selection modes
const BUS_SELECT_AC = 0;
const BUS_SELECT_STEP = 1;
const BUS_SELECT_MQ = 2;
const BUS_SELECT_CROSS = 3;
const BUS_SELECT_ALU = 4;
const BUS_SELECT_CORE = 5;
const BUS_SELECT_SWR = 6;
const BUS_SELECT_EXTERNAL = 7;

const BUS_LATCH_IR = 0;
const BUS_LATCH_MA = 1;
const BUS_LATCH_PC = 2;
const BUS_LATCH_AC = 3;
const BUS_LATCH_STEP = 4;
const BUS_LATCH_MQ = 5;
const BUS_LATCH_MB = 6;
const BUS_LATCH_CORE = 7;

// PC / MA select
const ADDR_SELECT_PC = 0;
const ADDR_SELECT_MA = 1;

// Address register modes
const ADDR_REG_MODE_EXT_OFF = 0;
const ADDR_REG_MODE_EXT_ON = 1;
const ADDR_REG_MODE_EXT_FLAG = 2;
const ADDR_REG_MODE_FORCE_ZERO = 3;

// ALU stuff
const ALU_OP_SELECT = 0;
const ALU_LINK_SELECT = 3;
const ALU_SELECT_SHIFTER = 5;
const ALU_SELECT_ONES = 6;
const ALU_LATCH_OB = 7;

const ALU_CLEAR = 0;
const ALU_BMA = 1;
const ALU_AMB = 2;
const ALU_ADD = 3;
const ALU_XOR = 4;
const ALU_OR = 5;
const ALU_AND = 6;
const ALU_PRESET = 7;

const ALU_SHIFT_RAR = 0;
const ALU_SHIFT_RAL = 1;
const ALU_SHIFT_RTR = 2;
const ALU_SHIFT_RTL = 3;

const ALU_LINK_KEEP = 0;
const ALU_LINK_COMP = 1;
const ALU_LINK_ARITH = 2;
const ALU_LINK_SHIFT = 3;


// Front panel stuff
const FP_NOOP = 0;
const FP_HALT_STEP = 1;
const FP_CONT = 2;
const FP_GOTO = 3;
const FP_EXAM = 4;
const FP_EXAM_NEXT = 5;
const FP_DEPT = 6;
const FP_DEPT_NEXT = 7;
const FP_READ_IN = 8;
const FP_XCT = 9;

// IOT stuff
const BUS_LATCH_WRTBK = 0;
const EXTRA_SIGNAL = 1;
const IOT_PULSE = 2;
const DEV_REQ_GRANT = 3;
const REQ_ADDR_PHASE = 4;
const JMP_I_DETECT = 5;
const INTERRUPT_DETECT = 6;
const READ_IN_PULSE = 7;


// MISC stuff
const HALT_INDICATE = 4;

// -- SERVICE MODE STEPS --

// Reset steps
const STEP_SRV_RESET_ENTRY = 0;
const STEP_SRV_RESET_AC_CLEAR = 1;

// Instruction management steps
const STEP_SRV_FETCH_IGDV = 2;		// Fetch the next instruction, ignore devices
const STEP_SRV_PC_NEXT = 3;			// Increment the program counter unconditionally
const STEP_SRV_PC_NEXT_IGFP = 4;	// Increment PC, ignore all front panel operations
const STEP_SRV_HALT = 5;			// Halt state, wait for something to happen
const STEP_SRV_REFETCH = 6;			// Perform a refetch and go back to waiting
const STEP_SRV_SHOW_CORE = 7;		// Place CORE[MA] into MB for debugging purposes
const STEP_SRV_MA_NEXT = 8;			// Increment MA and then show it
const STEP_SRV_XCT_NULL = 9;		// Null state to wait for IR to propagate
const STEP_SRV_AWAIT_NOFP = 10;		// Awaits for no switches to be depressed on the front panel


// IOT steps
const STEP_SRV_IOT_PHASE_ONE = 16;	// First phase of the IOT. Assert the IOT pulse
const STEP_SRV_IOT_PHASE_TWO = 17;  // Second phase of the IOT. Keep asserting IOT pulse and sample external value into MB at the end
const STEP_SRV_IOT_LATCH_AC = 18;	// Latch the result of the IOT into AC
const STEP_SRV_IOT_SKIP = 19;		// Skip based on IOT condition

// DRQ steps
const STEP_SRV_DRQ_COUNT_READ = 20;	// Place CORE[MA] into MB, OB. Hold "REQ_ADDR_PHASE"
const STEP_SRV_DRQ_COUNT_INC = 21;	// Place (OB OR MB) + 1 into CORE[MA], OB. Hold "REQ_ADDR_PHASE"
const STEP_SRV_DRQ_MA_INC = 22;		// Increment MA. Hold "REQ_ADDR_PHASE". Check if add to memory is selected and jump to fetch if so.
const STEP_SRV_DRQ_PTR_READ = 23;	// Place CORE[MA] into MB, OB
const STEP_SRV_DRQ_PTR_INC = 24;	// Place (OB OR MB) + 1 into CORE[MA] and MA
const STEP_SRV_DRQ_DATA_READ = 25;	// Place CORE[MA] into WRTBK
const STEP_SRV_DRQ_DATA_WRITE = 26;	// Place EXTERNAL into CORE[MA] and MB.

// READ-IN steps
const STEP_SRV_RDIN_WAIT = 27;		// "READ_IN_PULSE" is asserted, step will loop till either "IOT_WAIT" or "IOT_SKIP" are asserted.
const STEP_SRV_RDIN_READ = 28; 		// "READ_IN_PULSE" remains asserted. EXTRN is moved into core at PC.
const STEP_SRV_RDIN_CHECK = 29; 	// "READ_IN_PULSE" reset. If "IOT_SKIP" is asserted, jump to CONT logic. Otherwise move PC + 1 into PC
const STEP_SRV_RDIN_NULL_ONE = 30; 	// Null phase, "READ_IN_PULSE" remains reset
const STEP_SRV_RDIN_NULL_TWO = 31;	// Null phase, "READ_IN_PULSE" remains reset. Jump to step 2 on completion

// Various skips
const STEP_SRV_SKIP_ZERO = 32;		// Increment the program count if OB = 0
const STEP_SRV_SKIP_NOT_ZERO = 33;	// Increment the program count if OB != 0
const STEP_SRV_SKIP_OPR = 34;		// Skip based on operate condition
const STEP_SRV_SKIP = 35;			// Unconditional skip

// "Standard" fetch
const STEP_SRV_FETCH = 36;			// Fetch the next instruction. Alternatively, handle DRQ and IRQ starts

// Interrupt steps
const STEP_SRV_IRQ_SAVE_PC = 37;	// PC is stored in MB, OB
const STEP_SRV_IRQ_WRITE_PC = 38;	// The logical OR of MB and OB is place in CORE[MA]
const STEP_SRV_IRQ_MA_PC_INC = 39;	// MA + 1 is placed in the PC. Extend is enabled to ensure that bank 0 is selected

// EAE setup steps
const STEP_SRV_EAE_CLEAR_MQ = 48;	// Conditionally clear MQ
const STEP_SRV_EAE_COMP_LOAD = 49;	// Check if we need to complement MQ, if so load OB with 0777777
const STEP_SRV_EAE_OR_LOAD = 50;	// Check if we need to or AC with MQ, if so load OB with AC
const STEP_SRV_EAE_SC_LOAD = 51;	// Check if we need to or AC with SC, if so load OB with AC
const STEP_SRV_EAE_COMP_LATCH = 52;	// Perform 0777777 XOR MQ, latch it into MQ
const STEP_SRV_EAE_OR_LATCH = 53; 	// Perform AC OR MQ, latch it into AC
const STEP_SRV_EAE_SC_LOAD_SC = 54;	// Load MB with SC
const STEP_SRV_EAE_SC_LATCH = 55;	// Perform AC OR SC, latch it into AC

// EAE flag check steps
const STEP_SRV_MUL_MQ_CHECK = 56;	// Check if SC = zero, also check bit 0 of MQ
const STEP_SRV_DIV_MQ_SHIFT = 57;	// Shift MQ, quotent bit not set 
const STEP_SRV_DIV_MQ_SHIFT_Q = 58;	// Shift MQ, quotent bit is set
const STEP_SRV_DIV_AC_LOAD = 59;	// Load AC into OB, quotent bit not set
const STEP_SRV_DIV_AC_LOAD_Q = 60;	// Load AC into OB, quotent bit set
const STEP_SRV_NORM_AC_SHIFT = 61;	// Shift AC left once
const STEP_SRV_LRS_AC_SHIFT = 62;	// Shift AC right once
const STEP_SRV_LLS_MQ_SHIFT = 63;	// Shift MQ left once
const STEP_SRV_ALS_SC_CHECK = 47;	// Increment SC, check if SC is zero

// --- INSTRUCTION MODE STEPS

// General steps
const STEP_ISR_EXECUTE_BEGIN = 0;	// Beginning point for all instructions to execute
const STEP_ISR_INDEX_INC = 1;		// Optional step to increment the previously fetched MA and store it
const STEP_ISR_INDIR_COMPLETE = 2;	// First step that indirectable instructions take


// --- OPCODES ---

// CAL
const OPCODE_CAL = 0;
const STEP_ISR_CAL_INDIR = 1;		// Perform simple indirection on MA
const STEP_ISR_CAL_PC_MB = 2;		// Stash the program counter in MB, OB so it can be stored later 
const STEP_ISR_CAL_PC_STORE = 3;	// Store the program counter
const STEP_ISR_CAL_MA_PC = 4;		// Store the MA + 1 into PC


// DAC	
const OPCODE_DAC = 1;				// Initial step: Store AC into CORE[MA]

// JMS
const OPCODE_JMS = 2;				// Initial step: Transfer PC to MB, OB
const STEP_ISR_JMS_PC_STORE = 3;	// Store the program counter
const STEP_ISR_JMS_MA_PC = 4;		// Store the MA + 1 into PC

// DZM
const OPCODE_DZM = 3;				// Initial step: Store 0 into CORE[MA]

// LAC		
const OPCODE_LAC = 4;				// Initial step: Store CORE[MA] into AC

// XOR								
const OPCODE_XOR = 5;				// Initial step: Store CORE[MA] into MB
const STEP_ISR_XOR_AC_OB = 3;		// Send the accumulator to the operator buffer
const STEP_ISR_XOR_LATCH = 4;		// Latch the result of the XOR into AC

// ADD
const OPCODE_ADD = 6;				// Initial step: Store CORE[MA] into MB
const STEP_ISR_ADD_AC_OB = 3;		// Send the accumulator to the operator buffer
const STEP_ISR_ADD_LATCH = 4;		// Latch the result of the ADD into AC

// TAD
const OPCODE_TAD = 7;				// Initial step: Store CORE[MA] into MB
const STEP_ISR_TAD_AC_OB = 3;		// Send the accumulator to the operator buffer
const STEP_ISR_TAD_LATCH = 4;		// Latch the result of the TAD into AC

// XCT
const OPCODE_XCT = 8;				// Initial step: Perform a fetch using MA instead of PC
const STEP_ISR_XCT_NULL = 3;		// Null cycle before returning to instruction execution

// ISZ
const OPCODE_ISZ = 9;				// Initial step: Store CORE[MA] into OB, MB
const STEP_ISR_ISZ_INC = 3;			// Increment value in OB, MB, store in OB and CORE[MA]
const STEP_ISR_ISZ_NULL = 4;		// Null cycle before checking the value

// AND
const OPCODE_AND = 10;				// Initial step: Store CORE[MA] into MB
const STEP_ISR_AND_AC_OB = 3;		// Send the accumulator to the operator buffer
const STEP_ISR_AND_LATCH = 4;		// Latch the result of the AND into AC

// SAD
const OPCODE_SAD = 11;				// Initial step: Store CORE[MA] into MB
const STEP_ISR_SAD_AC_OB = 3;		// Send the accumulator to the operator buffer
const STEP_ISR_SAD_LATCH = 4;		// Latch the result of the XOR into OB
const STEP_ISR_SAD_NULL = 5;

// JMP
const OPCODE_JMP = 12;				// Conditional restore, Bit 18 of OB is moved into the link register
const STEP_JMP_LOAD_PC = 3;			// Move OR of OB and MB into PC

// IOT
const OPCODE_IOT = 14;

// OPR
const OPCODE_OPR = 15;				// Initial step: AC -> OB
const STEP_ISR_OPR_PRESET_MB = 1;	// Place 0777777 into MB
const STEP_OPR_STAGE_ONE = 0;		// First stage of OPR, complement / clear AC and L
const STEP_ISR_OPR_SWR_MB =  2;		// Move the switch register into OB
const STEP_OPR_STAGE_TWO = 1;		// Perform shift operations or OR in the switch register

// Instructions defined here will allow for indirect addressing
const INDIRECTABLE = [
	OPCODE_DAC,
	OPCODE_JMS,
	OPCODE_DZM,
	OPCODE_LAC,
	OPCODE_XOR,
	OPCODE_ADD,
	OPCODE_TAD,
	OPCODE_XCT,
	OPCODE_ISZ,
	OPCODE_AND,
	OPCODE_SAD,
	OPCODE_JMP
];

// EAE
const OPCODE_EAE = 13;				// Initial step: Move AC into OB. Check if we need to set link to AC['0]
const STEP_ISR_EAE_SET_LINK = 1;	// Set link to AC['0]
const STEP_EAE_SET_AC_SIGN = 32;	// If IR['6] is set, update EAE AC sign to FLAG_LINK or 0
const STEP_EAE_SET_LINK_INIT = 33;	// Set link init to FLAG_LINK
const STEP_EAE_OR_MQ_AC = 34;		// Either or MQ with AC or complement AC
const STEP_EAE_OR_MQ_AC_LOAD = 35;	// Load MQ into MB
const STEP_EAE_OR_MQ_AC_LATCH = 36; // Latch AC OR MQ into MQ
const STEP_EAE_COMP_AC = 37;		// Latch AC XOR 0777777 into AC
const STEP_EAE_CLEAR_AC = 38;		// If IR['8] then set AC to 0
const STEP_EAE_COM_LOAD_MQ = 39;	// Check if we need to complement MQ or move onto SC load
const STEP_EAE_COM_LOAD_SC = 40;	// Load SC to be negated
const STEP_EAE_COM_COMP_MQ = 41;	// Complement MQ
const STEP_EAE_MUL_CHACS = 42;		// Multiply check AC sign
const STEP_EAE_DIV_CHACS = 43; 		// Division check AC sign

const STEP_EAE_PC_NEXT = 63;		// Increment PC and fetch next instruction

const STEP_EAE_EXECUTE_BEGIN = 0;	// First step in EAE instruction execution
const STEP_EAE_COMMON_COMPLETE = 1;	// Common instruction setup complete step

// --- EAE OPCODES ---

// EAE Setup Class
const EAE_OPCODE_SETUP = 0;			// Initial step: Load MQ into MB, jump into service decode mode

// EAE Multiplication Class
const EAE_OPCODE_MUL = 1;			// Initial step: Reset FLAG_LINK
const STEP_EAE_MUL_NEG_SC = 1;		// Negate SC and load
const STEP_EAE_MUL_MQ_LOOP_LOAD = 2;// Pre-loop MQ load
const STEP_EAE_MUL_READ_PC = 3;		// Read CORE[PC] into MB
const STEP_EAE_MUL_SC_INC = 4;		// Null cycle, also increment SC here
const STEP_EAE_MUL_COMP_FLAG = 5;	// Conditionally complement the flag link if needed
const STEP_EAE_MUL_ADD = 6;			// Add OB + MB = AC
const STEP_EAE_MUL_AC_SHIFT = 7;	// Right shift AC and store in link
const STEP_EAE_MUL_MQ_LOAD = 8;		// Load MQ prior to shift
const STEP_EAE_MUL_MQ_SHIFT = 9;	// Right shift MQ
const STEP_EAE_MUL_PACS = 10;		// Multiply positive AC sign handling
const STEP_EAE_MUL_NACS = 11;		// Multiply negative AC sign handling
const STEP_EAE_MUL_COMP_MQ = 12;	// Complement MQ
const STEP_EAE_MUL_AC_LOAD = 13;	// Load AC into MB
const STEP_EAE_MUL_COMP_AC = 14;	// Complement AC

// EAE Null Class
const EAE_OPCODE_NULL = 2;			// Just fetch the next instruction

// EAE Division Class
const EAE_OPCODE_DIV = 3;			// Initial step: Reset FLAG_LINK
const STEP_EAE_DIV_NEG_SC = 1;		// Negate SC and save to MA
const STEP_EAE_DIV_READ_PC = 2;		// Read CORE[PC] into MB
const STEP_EAE_DIV_AC_LOAD = 3;		// Load AC into OB
const STEP_EAE_DIV_OVFL = 4;		// Check for overflow, update flag if occured
const STEP_EAE_DIV_PC_NEXT = 5;		// Increment the PC, we needed to do this eventually
const STEP_EAE_DIV_PREPARE = 6;		// Either exit after overflow, or load SC and prepare to loop
const STEP_EAE_DIV_SC_INC = 7;		// Increment SC prior to looping
const STEP_EAE_DIV_MQ_LOAD = 8;		// Load MQ into OB, also complement link and check link bit
const STEP_EAE_DIV_AC_SHIFT = 9;	// Shift AC left, do an add next
const STEP_EAE_DIV_AC_SHIFT_Q = 10; // Shift AC left, do a sub next
const STEP_EAE_DIV_ADD = 11;		// Perform the addition, loop again
const STEP_EAE_DIV_SUB = 12;		// Perform the subtraction, loop again
const STEP_EAE_DIV_ADD_FIN = 13;	// Optional final addition
const STEP_EAE_DIV_NACS = 14;		// Division negative AC sign handling
const STEP_EAE_DIV_PACS = 15;		// Division positive AC sign handling
const STEP_EAE_DIV_MQ_LOAD_TWO = 16;// Load MQ into OB in preparation of a complement 
const STEP_EAE_DIV_MQ_COMP = 17;	// Complement MQ


// EAE Normalization Class
const EAE_OPCODE_NORM = 4;			// Initial step: Put 0777777 into OB
const STEP_EAE_NORM_NEG_SC = 1;		// Negate SC and load
const STEP_EAE_NORM_AC_INIT = 2;	// Initialize AC into OB
const STEP_EAE_NORM_GETBIT_A = 3;	// Shift OB[17] into link register
const STEP_EAE_NORM_GETBIT_B = 4;	// Shift OB[16] into link register
const STEP_EAE_NORM_CHECK_A = 5;	// Check the contents of OB[17]
const STEP_EAE_NORM_CHECK_BX = 6;	// Check contents of OB[16], OB[17] = 0
const STEP_EAE_NORM_CHECK_BY = 7;	// Check contents of OB[16], OB[17] = 1  
const STEP_EAE_NORM_MQ_SHIFT = 8;	// Shift MQ left once
const STEP_EAE_NORM_AC_LOAD = 9;	// Load AC into OB
const STEP_EAE_NORM_LINK_REST = 10;	// Restore link flag

// EAE Long Right Shift Class
const EAE_OPCODE_LRS = 5;			// Initial step: Put 0777777 into OB
const STEP_EAE_LRS_NEG_SC = 1;		// Negate SC and load
const STEP_EAE_LRS_LINK_REST = 2;	// Restore link flag and put AC into OB
const STEP_EAE_LRS_MQ_LOAD = 3;		// Load MQ into OB, increment SC
const STEP_EAE_LRS_MQ_SHIFT = 4;	// Shift MQ left once

// EAE Long Left Shift Class
const EAE_OPCODE_LLS = 6;			// Initial step: Put 0777777 into OB
const STEP_EAE_LLS_NEG_SC = 1;		// Negate SC and load
const STEP_EAE_LLS_LINK_REST = 2;	// Restore link flag and put MQ into OB
const STEP_EAE_LLS_AC_LOAD = 3;		// Load AC into OB, increment SC
const STEP_EAE_LLS_AC_SHIFT = 4;	// Shift AC left once

// EAE AC Left Shift Class
const EAE_OPCODE_AC_LEFT = 7;		// Initial step: Put 0777777 into OB
const STEP_EAE_ALS_NEG_SC = 1;		// Negate SC and load
const STEP_EAE_ALS_LINK_REST = 2;	// Restore link flag and put AC into OB
const STEP_EAE_ALS_AC_SHIFT = 3;	// Shift AC left once

/*
 * Part of the propagation process
 *
 * Figures out what the next micro-state of the processor should be. Nothing should actually get latched here
 * Think of this as a lookup table with a single output for every unique input
 */
function decode(input) {
		
	// --- INPUTS ---
	//
	// I[11:12] = Decode Mode
	// If Decode Mode == 0 (Service Mode)
	// 	I[0:5] = Current step
	//	I[6] = Step zero flag
	//	If Step < 32:
	//		If Step < 16:
	//			I[7:10] = Front panel status
	//		Else:
	//			I[7] = DMA request
	//			I[8] = Data channel request
	//			I[9] = IOT skip request
	//			I[10] = IOT wait request
	//	If Step >= 32:
	//		If Step < 48:
	//			I[7] = Zero flag
	//			I[8] = OPR skip flag
	//			I[9] = Device request
	//			I[10] = Interrupt request
	//		Else:
	//			I[7] = Or AC/SC	(IR['17])
	//			I[8] = Or AC/MQ (IR['16])
	//			I[9] = Complement MQ (IR['15])
	//			I[10] = Clear MQ (IR['5])
	//			
	// If Decode Mode == 1 (Instruction Mode)
	//	I[0:2] = Current step
	//	I[3] = IR['14]
	//	I[4] = Indirection
	//	I[5:8] = Instruction
	//	I[9] = Restore Pending
	//	I[10] =  MA auto index
	// If Decode Mode == 2 (Operate Mode)
	//	I[0] = Current step
	//	I[1] = CMA
	//	I[2] = CML
	//	I[3] = OAS
	//	I[4] = RAL
	//	I[5] = RAR
	//	I[6] = HLT
	//	I[7] = AROT (Additional Rotate)
	//	I[8] = CLL
	//	I[9] = CLA
	//	I[10] = Link Flag
	// If Decode Mode == 3 (Misc Mode)
	//	I[0:5] = Current step
	//	I[6] = Link Flag
	//	If Step < 32:
	//		I[7:9] = EAE opcode (IR['11:'9])
	//		I[10] = EAE link init
	//	Else:
	//		I[7] = Clear AC (IR['8])
	//		I[8] = Or MQ/AC (IR['7])
	//		I[9] = Load EAE AC sign (IR['6])
	//		I[10] = EAE AC sign
	//
	// --- OUTPUTS ---
	//
	// O[0][0:5] = Next step
	// O[0][6:7] = Next decode mode
	//
	// O[1][0] = Latch IR
	// O[1][1] = Latch MA
	// O[1][2] = Latch PC
	// O[1][3] = Latch AC
	// O[1][4] = Latch STEP
	// O[1][5] = Latch MQ
	// O[1][6] = Latch MB / Latch FLAG_LINK_INIT / Latch FLAG_EAE_AC_SIGN
	// O[1][7] = Write Core
	//
	// O[2][0:2] = Define bus select
	//	0: AC register
	//	1: STEP register
	//	2: MQ register
	//	3: PC crossbar
	//	4: ALU result
	// 	5: Core
	//  6: Switch register
	//	7: External
	// O[2][3] = Select PC / MA address
	// O[2][4] = Halt indicator
	// O[2][5:6] = Address register mode
	// O[2][7] = Constant generation
	//	0: ALU | 0 / ADDR + 0
	//	1: ALU | 020 / ADDR + 1 / FLAG_LINK_INIT -> FLAG_EAE_AC_SIGN / NEXT_FLAG_LINK -> FLAG_LINK_INIT
	//
	// O[3][0] = Latch WRTBK
	// O[3][1] = Clear all flags
	// O[3][2] = IOT pulse
	// O[3][3] = Device request grant
	// O[3][4] = Request address phase
	// O[3][5] = JMP I detect
	// O[3][6] = Interrupt detect
	// O[3][7] = READ-IN pulse
	//
	// O[4][0:2] = ALU operation select
	// O[4][3:4] = Link operation select
	//	0: Keep Link
	//	1: Complement Link
	//	2: Arith -> Link
	//	3: Shifter -> Link
	// O[4][5] = Select shifter
	// O[4][6] = Set 1-s complement mode
	// O[4][7] = Latch OB / Latch FLAG_LINK
	//
	// O[5] = Instruction fetch cycle
	
	let latch_ir = 0;
	let latch_ma = 0;
	let latch_pc = 0;
	let latch_ac = 0;
	let latch_step = 0;
	let latch_mq = 0;
	let latch_mb = 0;
	let write_core = 0;
	
	let alu_op_select = 0;
	let alu_link_select = 0;
	let alu_select_shifter = 0;
	let alu_select_ones = 0;
	let latch_ob = 0;
	
	let bus_output_select = BUS_SELECT_AC;
	
	let select_pc_ma = ADDR_SELECT_PC;
	let constant_value = 0;
	
	// Default extended addressing mode
	let address_register_mode = ADDR_REG_MODE_EXT_FLAG;
	
	// IOT stuff
	let latch_wrtbk = 0;
	let extra_signal = 0;
	let iot_pulse = 0;
	let dev_req_grant = 0;
	let req_addr_phase = 0;
	let jmp_i_detect = 0;
	let interrupt_detect = 0;
	let read_in_pulse = 0;

	// Debug stuff
	let halt_indicator = 0;
	let ir_fetch_indicate = 0;
	
	// Get the decode mode
	// The next decode mode will default to the current
	let decode_mode = getbit(input, 11, 2);
	let next_decode_mode = decode_mode;
	
	let next_step = STEP_SRV_RESET_ENTRY;
	let next_state = 0;
	if (decode_mode == DECODE_MODE_SERVICE) {
		
		// Misc step decoding
		let step = getbit(input, 0, 6);
		let flag_step_zero = getbit(input, 6, 1);
		
		// Front panel domain
		let front_panel_state = getbit(input, 7, 4);
		
		// Device status domain
		let dma_request = getbit(input, 7, 1);
		let data_chan_request = getbit(input, 8, 1);
		let flag_iot_skip = getbit(input, 9, 1);
		let flag_iot_wait = getbit(input, 10, 1);
		
		// Flag / request domain
		let flag_zero = getbit(input, 7, 1);
		let flag_skip = getbit(input, 8, 1);
		let device_req = getbit(input, 9, 1);
		let interrupt_req = getbit(input, 10, 1);
		
		// EAE bit decoding
		let eae_or_ac_sc = getbit(input, 7, 1);
		let eae_or_ac_mq = getbit(input, 8, 1);
		let eae_comp_mq = getbit(input, 9, 1);
		let eae_clear_mq = getbit(input, 10, 1);
		
		if (doTrace && enableUcTrace) {
			console.log("Decode SRV: " + step);
		}
		
		switch (step) {
			// --- SYSTEM RESET BLOCK ---
			
			// Reset condition
			// (This is the hardcoded entry point)
			// NO-OP
			case STEP_SRV_RESET_ENTRY:
				next_step = STEP_SRV_RESET_AC_CLEAR;
				break;
				
			// Clear out the all of the registers
			// EXT_ON -> ADDR_REG_MODE
			// 0 -> PC, AC, MQ, MA, STEP
			// STEP_SRV_REFETCH -> NEXT
			case STEP_SRV_RESET_AC_CLEAR:
				
				// Set the bus to 0
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_CLEAR;
				
				// We enable extension so the entire PC / MA gets reset
				address_register_mode = ADDR_REG_MODE_EXT_ON;
				
				// Perform a write on AC, MQ, STEP
				latch_ac = 1;
				latch_mq = 1;
				latch_step = 1;
				
				// TODO: Reset all of the flags
				next_step = STEP_SRV_REFETCH;
				break;
				
			// --- INSTRUCTION MANAGEMENT BLOCK ---
			
			// Start an instruction execution cycle
			// The instruction should be fetched from memory
			// We should also check for interrupts and device requires
			// IF DEVICE_REQ:
			//  1 -> DEV_REQ_GRANT
			//  1 -> REQ_ADDR_PHASE
			//  EXT_ON -> ADDR_REG_MODE
			//  EXTERNAL -> MA
			//  STEP_SRV_DRQ_COUNT_READ -> NEXT
			// ELSE IF INTERRUPT_REQ:
			//  EXT_ON -> ADDR_REG_MODE
			//  0 -> MA
			//  STEP_SRV_IRQ_SAVE_PC -> NEXT
			// ELSE:
			//  EXT_OFF -> ADDR_REG_MODE
			//  CORE[PC] -> IR, MA, OB, MB
			//  STEP_SRV_PC_NEXT -> NEXT
			case STEP_SRV_FETCH:
				
				if (device_req) {
					
					// Raise device request and address phase signals
					req_addr_phase = 1;
					dev_req_grant = 1;
					
					// Read external value into MA
					address_register_mode = ADDR_REG_MODE_EXT_ON;
					bus_output_select = BUS_SELECT_EXTERNAL;
					latch_ma = 1;
				
					
					next_step = STEP_SRV_DRQ_COUNT_READ;
					break;
					
				} else if (interrupt_req) {
					
					// Raise interrupt detect pulse
					//interrupt_detect = 1;
					
					// Put zero on the bus
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_CLEAR;
					
					// Place it in MA
					address_register_mode = ADDR_REG_MODE_EXT_ON;
					latch_ma = 1;
					
					//console.log("Entering into IRQ path");
					next_step = STEP_SRV_IRQ_SAVE_PC;
					break;
					
				} else {
					// Fetch the instruction from memory
					// Read from core, put it in IR, MA, and MB
					address_register_mode = ADDR_REG_MODE_EXT_OFF;
					bus_output_select = BUS_SELECT_CORE;
					select_pc_ma = ADDR_SELECT_PC;
					
					// Latch IR, MA, OB, MB
					latch_ir = 1;
					latch_ma = 1;
					latch_ob = 1;
					latch_mb = 1;
					
					// Debug: indicate IR fetch
					ir_fetch_indicate = 1;
					
					next_step = STEP_SRV_PC_NEXT;
					break;
					
				}
				
			// Start an instruction execution cycle
			// The instruction should be fetched from memory
			// No device requests will be sampled here
			// EXT_OFF -> ADDR_REG_MODE
			// CORE[PC] -> IR, MA, OB, MB
			// STEP_SRV_PC_NEXT -> NEXT
			case STEP_SRV_FETCH_IGDV:
				
				// Fetch the instruction from memory
				// Read from core, put it in IR, MA, and MB
				address_register_mode = ADDR_REG_MODE_EXT_OFF;
				bus_output_select = BUS_SELECT_CORE;
				select_pc_ma = ADDR_SELECT_PC;
				
				// Latch IR, MA, OB, MB
				latch_ir = 1;
				latch_ma = 1;
				latch_ob = 1;
				latch_mb = 1;
				
				// Debug: indicate IR fetch
				ir_fetch_indicate = 1;
				
				next_step = STEP_SRV_PC_NEXT;
				break;
			
			// Increment the program counter before instruction execution
			// This after to fetch so that the previously read instruction has
			// time to be decoded
			// Alternativly, if the front panel needs attention we should do that 
			// instead
			// IF FP_HALT_STEP OR FP_XCT:
			//  STEP_SRV_AWAIT_NOFP -> NEXT
			// ELSE:
			//  PC + 1 -> PC
			//  STEP_ISR_EXECUTE_BEGIN -> NEXT
			case STEP_SRV_PC_NEXT:
				
				if (front_panel_state == FP_HALT_STEP || front_panel_state == FP_XCT) {
					// Do nothing and start waiting for the front panel to be neutral
					next_step = STEP_SRV_AWAIT_NOFP;
					break;
				} else {
					// Increment the PC
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;

					next_step = STEP_ISR_EXECUTE_BEGIN;
					next_decode_mode = DECODE_MODE_INSTRUCTION;
					break;
				}
				
			// Increment the program counter before instruction execution
			// This after to fetch so that the previously read instruction has
			// time to be decoded
			// PC + 1 -> PC
			// STEP_ISR_EXECUTE_BEGIN -> NEXT
			case STEP_SRV_PC_NEXT_IGFP:
					// Increment the PC
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_PC;
				latch_pc = 1;
				constant_value = 1;

				next_step = STEP_ISR_EXECUTE_BEGIN;
				next_decode_mode = DECODE_MODE_INSTRUCTION;
				break;
				
			// Await for no switches to be depressed on the front panel
			// When that happens, go to the halt loop
			// IF FP_NOOP:
			//  STEP_SRV_HALT -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH_SKIP_FP -> NEXT
			case STEP_SRV_AWAIT_NOFP:
				
				if (front_panel_state == FP_NOOP) {
					// Go to the halt loop and await a command
					next_step = STEP_SRV_HALT;
					break;
				} else {
					// Keep waiting for a neutral front panel
					next_step = STEP_SRV_AWAIT_NOFP;
					break;
				}
				
			// The halt state, await for a front panel switch to be depressed
			// IF FP_HALT_STEP:
			//  EXT_OFF -> ADDR_REG_MODE
			//  CORE[PC] -> IR, MA, OB, MB
			//  STEP_SRV_PC_NEXT_IGFP -> NEXT
			// ELSE IF FP_CONT:
			//  STEP_SRV_FETCH -> NEXT
			// ELSE IF FP_GOTO:
			//  EXT_ON -> ADDR_REG_MODE
			//  SW -> PC
			//  STEP_SRV_REFETCH -> NEXT
			// ELSE IF FP_EXAM:
			//  EXT_ON -> ADDR_REG_MODE
			//  SW -> MA
			//  STEP_SRV_SHOW_CORE -> NEXT
			// ELSE IF FP_EXAM_NEXT:
			//  MA + 1 -> MA
			//  STEP_SRV_MA_NEXT -> NEXT
			// ELSE IF FP_DEPT:
			//  SW -> CORE[MA]
			//  STEP_SRV_SHOW_CORE -> NEXT
			// ELSE IF FP_DEPT_NEXT
			//  SW -> CORE[MA]
			//  STEP_SRV_MA_NEXT -> NEXT
			// ELSE IF FP_XCT:
			//  SW -> IR, MA, OB, MB
			//  STEP_ISR_EXECUTE_BEGIN -> NEXT
			// ELSE IF FP_READ_IN:
			//	SW -> PC
			//  STEP_SRV_RDIN_WAIT -> NEXT
			//  
			// ELSE:
			//  STEP_SRV_HALT -> NEXT
			case STEP_SRV_HALT:
			
				// Indicate halt
				halt_indicator = 1;
			
				switch (front_panel_state) {
					
					case FP_HALT_STEP:
						// We are doing a single step, re-read in the instruction
						// Read from core, put it in IR, MA, and MB
						address_register_mode = ADDR_REG_MODE_EXT_OFF;
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_PC;
						
						// Latch IR, MA, OB, MB
						latch_ir = 1;
						latch_ma = 1;
						latch_ob = 1;
						latch_mb = 1;
						
						next_step = STEP_SRV_PC_NEXT_IGFP;
						break;
						
					case FP_CONT:
						// We are going back to normal operation
						next_step = STEP_SRV_FETCH;
						break;
					
					case FP_GOTO:
						// Update the program counter using the switch register
						address_register_mode = ADDR_REG_MODE_EXT_ON;
						bus_output_select = BUS_SELECT_SWR;
						
						// Latch PC
						latch_pc = 1;
						
						// Refetch
						next_step = STEP_SRV_REFETCH;
						break;
						
					case FP_EXAM:
						// Update the memory address using the switch register
						address_register_mode = ADDR_REG_MODE_EXT_ON;
						bus_output_select = BUS_SELECT_SWR;
						
						// Latch MA
						latch_ma = 1;
						
						// Show on MB
						next_step = STEP_SRV_SHOW_CORE;
						break;
						
					case FP_EXAM_NEXT:
						// Increment MA
						next_step = STEP_SRV_MA_NEXT;
						break;
						
					case FP_DEPT:
						// Place the switch register on the bus
						bus_output_select = BUS_SELECT_SWR;
						
						// Get ready to put the value into core
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						
						// Show on MB
						next_step = STEP_SRV_SHOW_CORE;
						break;
						
					case FP_DEPT_NEXT:
						// Place the switch register on the bus
						bus_output_select = BUS_SELECT_SWR;
						
						// Get ready to put the value into core
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						
						// Show on MB
						next_step = STEP_SRV_MA_NEXT;
						break;
						
					case FP_XCT:
						// Place the switch register on the bus
						bus_output_select = BUS_SELECT_SWR;
						
						// Do normal fetch stuff
						// Latch IR, MA, OB, MB
						latch_ir = 1;
						latch_ma = 1;
						latch_ob = 1;
						latch_mb = 1;
						
						// Execute the instruction
						next_step = STEP_SRV_XCT_NULL;
						break;
					
					case FP_READ_IN:
						// Place the switch register on the bus
						bus_output_select = BUS_SELECT_SWR;
						
						// Latch into PC
						address_register_mode = ADDR_REG_MODE_EXT_ON;
						latch_pc = 1;
					
						// Start READ-IN process
						next_step = STEP_SRV_RDIN_WAIT;
						break;
					
					default:
						// Keep on waiting for something to happen
						next_step = STEP_SRV_HALT;
						break;
				}
				break;
				
			// Perform a refetch to update register values
			// When completed, return to the halt loop
			// EXT_OFF -> ADDR_REG_MODE
			// CORE[PC] -> IR, MA, OB, MB
			// STEP_SRV_AWAIT_NOFP -> NEXT
			case STEP_SRV_REFETCH:
			
				// Fetch the instruction from memory
				// Read from core, put it in IR, MA, and MB
				address_register_mode = ADDR_REG_MODE_EXT_OFF;
				bus_output_select = BUS_SELECT_CORE;
				select_pc_ma = ADDR_SELECT_PC;
				
				// Latch IR, MA, OB, MB
				latch_ir = 1;
				latch_ma = 1;
				latch_ob = 1;
				latch_mb = 1;
				
				// Go back to waiting for the NOFP state
				next_step = STEP_SRV_AWAIT_NOFP;
				break;
				
			// Use MA to fetch from core and put it in MB
			// CORE[MA] -> MB
			// STEP_SRV_AWAIT_NOFP -> NEXT
			case STEP_SRV_SHOW_CORE:
			
				// Put CORE[MA] on the bus
				bus_output_select = BUS_SELECT_CORE;
				select_pc_ma = ADDR_SELECT_MA;
				
				// Latch MB
				latch_mb = 1;
				
				// Go back to waiting for the NOFP state
				next_step = STEP_SRV_AWAIT_NOFP;
				break;
				
			// Increment MA
			// MA + 1 -> MA
			// STEP_SRV_SHOW_CORE -> NEXT
			case STEP_SRV_MA_NEXT:
				// Increment MA
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_MA;
				constant_value = 1;
				
				// Latch MA
				latch_ma = 1;
				
				// Show on MB
				next_step = STEP_SRV_SHOW_CORE;
				break;
				
			// Start executing an arbitrary instruction in IR
			case STEP_SRV_XCT_NULL:
				// Begin instruction execution
				next_decode_mode = DECODE_MODE_INSTRUCTION;
				next_step = STEP_ISR_EXECUTE_BEGIN;
				break;
			
				
			// Increment the program counter if OB = 0
			// IF FLAG_ZERO:
			//  PC + 1 -> PC
			// STEP_SRV_FETCH -> NEXT
			case STEP_SRV_SKIP_ZERO:
				if (flag_zero) {
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;
				}
				
				next_step = STEP_SRV_FETCH;
				break;
				
			// Increment the program counter if OB != 0
			// IF !FLAG_ZERO:
			//  PC + 1 -> PC
			// STEP_SRV_FETCH -> NEXT
			case STEP_SRV_SKIP_NOT_ZERO:
				if (!flag_zero) {
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;
				}
				
				next_step = STEP_SRV_FETCH;
				break;
				
			// Increment the program counter based on the skip flag
			// If the skip flag is not set, set MB to the switch register
			// IF FLAG_SKIP:
			//  PC + 1 -> PC
			//  STEP_ISR_OPR_SWR_MB -> NEXT
			// ELSE:
			//  SW -> MB
			//  STEP_OPR_STAGE_TWO -> NEXT
			case STEP_SRV_SKIP_OPR:
				if (flag_skip) {
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;
					
					next_decode_mode = DECODE_MODE_INSTRUCTION;
					next_step = STEP_ISR_OPR_SWR_MB;
				} else {
					// Put the switch register on the bus
					bus_output_select = BUS_SELECT_SWR;
					
					// Latch MB
					latch_mb = 1;
					
					// Do the second stage of the OPeRate
					next_decode_mode = DECODE_MODE_OPERATE;
					next_step = STEP_OPR_STAGE_TWO;
				}
				break;
				
			// Increment the program counter, then fetch
			// PC + 1 -> PC
			// STEP_SRV_FETCH -> NEXT
			case STEP_SRV_SKIP:
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_PC;
				latch_pc = 1;
				constant_value = 1;

				
				next_step = STEP_SRV_FETCH;
				break;
				
			// First phase of the IOT, not much to do here
			// MA -> ADDRESS BUS
			// 1 -> IOT_PULSE
			// STEP_SRV_IOT_PHASE_TWO -> NEXT
			case STEP_SRV_IOT_PHASE_ONE:
			
				// Put MA on the address bus
				select_pc_ma = ADDR_SELECT_MA;
				
				// Set IOT pulse
				iot_pulse = 1;

				next_step = STEP_SRV_IOT_PHASE_TWO;
				break;
				
			// If the wait flag is set, just do phase two again
			// Perform a logical OR of OB and MB, place in AC
			// MA -> ADDRESS BUS
			// IF FLAG_IOT_WAIT:
			//  GOTO STEP_SRV_IOT_PHASE_TWO
			// OB OR MB -> AC
			// STEP_SRV_IOT_SKIP -> NEXT
			case STEP_SRV_IOT_LATCH_AC:
			
				// Put MA on the address bus
				select_pc_ma = ADDR_SELECT_MA;
				
				if (!flag_iot_wait) {
					// Put ALU on the bus
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_OR;
					
					// Latch AC
					latch_ac = 1;
					
					next_step = STEP_SRV_IOT_SKIP;
					break;
				}
				
				// Fall to STEP_SRV_IOT_PHASE_TWO
				
			// Second phase of the IOT, same as phase one but we sample the external input
			// MA -> ADDRESS BUS
			// EXTERNAL -> MB
			// 1 -> IOT_PULSE
			// STEP_SRV_IOT_PHASE_TWO -> NEXT
			case STEP_SRV_IOT_PHASE_TWO:
			
				// Put MA on the address bus
				select_pc_ma = ADDR_SELECT_MA;
				
				// Set IOT pulse
				iot_pulse = 1;
				
				// Sample external into MB
				latch_mb = 1;
				bus_output_select = BUS_SELECT_EXTERNAL;

				next_step = STEP_SRV_IOT_LATCH_AC;
				break;
				
			// Increment the program counter if FLAG_IOT_SKIP != 0
			// IF FLAG_IOT_SKIP:
			//  PC + 1 -> PC
			// STEP_SRV_FETCH_IGDV -> NEXT
			case STEP_SRV_IOT_SKIP:
				if (flag_iot_skip) {
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;
				}
				
				next_step = STEP_SRV_FETCH_IGDV;
				break;
				
			// Waiting phase of READ-IN operation
			// Loops until processor recieves IOT_SKIP or IOT_WAIT
			// 1 -> READ_IN_PULSE
			// IF FLAG_IOT_SKIP OR FLAG_IOT_WAIT:
			//  STEP_SRV_RDIN_READ -> NEXT
			// ELSE:
			//  STEP_SRV_RDIN_WAIT -> NEXT
			case STEP_SRV_RDIN_WAIT:
			
				// Set READ_IN pulse
				read_in_pulse = 1;
				
				// Cycle MB
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;
				latch_mb = 1;
				latch_ob = 1;
				
				// Do we continue looping?
				if (flag_iot_skip || flag_iot_wait) {
					next_step = STEP_SRV_RDIN_READ;
				} else {
					next_step = STEP_SRV_RDIN_WAIT
				}
			
				break;
				
			// Read phase, sample EXTRN into CORE[PC]
			// Continue asserting "READ_IN_PULSE"
			// 1 -> READ_IN_PULSE
			// EXTRN -> CORE[PC]
			// STEP_SRV_RDIN_CHECK -> NEXT
			case STEP_SRV_RDIN_READ:

				// Set READ_IN pulse
				read_in_pulse = 1;
				
				// Set the constant value to indicate that the flags should be reset
				constant_value = 1;
				
				// Sample from I/O device
				bus_output_select = BUS_SELECT_EXTERNAL;
				
				// Write to CORE[MA]
				select_pc_ma = ADDR_SELECT_PC;
				latch_mb = 1;
				latch_ob = 1;
				write_core = 1;
			
				next_step = STEP_SRV_RDIN_CHECK;
				break;
				
			// Depending on the condition, either prepare to CONT or increment PC
			// IF FLAG_IOT_WAIT:
			//  PC + 1 -> PC
			//  STEP_SRV_RDIN_NULL_ONE -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH_IGDV -> NEXT
			case STEP_SRV_RDIN_CHECK:
				
				// Set the constant value to indicate that the flags should be reset
				// and also for incrementing
				constant_value = 1;
			
				if (flag_iot_wait) {
					// Set bus to crossbar with increment
					bus_output_select = BUS_SELECT_CROSS;
					
					// Latch the program counter, no extension
					address_register_mode = ADDR_REG_MODE_EXT_OFF;
					latch_pc = 1;
					
					// Move on to null phases
					next_step = STEP_SRV_RDIN_NULL_ONE;
				} else {
					// Continue
					next_step = STEP_SRV_FETCH_IGDV;
					//next_step = STEP_SRV_REFETCH;
				}
			
				break;
				
			// Null phase #1
			// We need to give time for the device to finish resetting
			// STEP_SRV_RDIN_NULL_TWO -> NEXT
			case STEP_SRV_RDIN_NULL_ONE:
				
				// Not much to see here
				next_step = STEP_SRV_RDIN_NULL_TWO;
				break;
				
			// Null phase #2
			// STEP_SRV_RDIN_WAIT -> NEXT
			case STEP_SRV_RDIN_NULL_TWO:
				
				// Restart READ-IN
				next_step = STEP_SRV_RDIN_WAIT;
				break;
				
			
			// Core is read at MA and written to MB
			// "REQ_ADDR_PHASE" held
			// If DMA is select, read into WRTBK instead
			// 1 -> DEV_REQ_GRANT
			// 1 -> REQ_ADDR_PHASE
			// IF DMA_REQUEST AND !DATA_CHAN_REQUEST:
			//  CORE[MA] -> WRTBK, MB
			//  STEP_SRV_DRQ_DATA_READ -> NEXT
			// ELSE
			//  CORE[MA] -> MB, OB
			//  STEP_SRV_DRQ_COUNT_INC -> NEXT
			case STEP_SRV_DRQ_COUNT_READ:
			
				// Raise device request and address phase signals
				req_addr_phase = 1;
				dev_req_grant = 1;
				
				// Prepare to read from CORE[MA]
				select_pc_ma = ADDR_SELECT_MA;
				bus_output_select = BUS_SELECT_CORE;
				
				if (dma_request && !data_chan_request) {
					latch_wrtbk = 1;
					latch_mb = 1;
					next_step = STEP_SRV_DRQ_DATA_READ;
				} else {
					latch_ob = 1;
					latch_mb = 1;
					next_step = STEP_SRV_DRQ_COUNT_INC;
				}
				break;
				
			// Value in MB, OB incremented and written back to core at MA and OB
			// "REQ_ADDR_PHASE" held
			// EXT_ON -> ADDR_REG_MODE
			// 1 -> DEV_REQ_GRANT
			// 1 -> REQ_ADDR_PHASE
			// (OB OR MB) + 1 -> CORE[MA], MA, OB, MB
			// STEP_SRV_DRQ_MA_INC -> NEXT
			case STEP_SRV_DRQ_COUNT_INC:
				
				// Raise device request and address phase signals
				req_addr_phase = 1;
				dev_req_grant = 1;
				
				// Setup ALU to increment
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;
				alu_select_ones = 1;
				
				// Prepare to to CORE[MA], MA, OB, MB
				address_register_mode = ADDR_REG_MODE_EXT_ON;
				select_pc_ma = ADDR_SELECT_MA;
				write_core = 1;
				latch_mb = 1;
				latch_ob = 1;
				latch_ma = 1;
				
				next_step = STEP_SRV_DRQ_MA_INC;
				break;
				
			// Value in MA incremented
			// If add to memory selected, Jump to fetch without device request logic
			// "INCREMENT_ZERO_PUSLE" will be generated if needed
			// 1 -> DEV_REQ_GRANT
			// 1 -> REQ_ADDR_PHASE
			// MA + 1 -> MA
			// IF DATA_CHAN_REQUEST AND !DMA_REQUEST:
			//  STEP_SRV_DRQ_PTR_READ -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH_IGDV -> NEXT
			case STEP_SRV_DRQ_MA_INC:
			
				// Raise device request and address phase signals
				req_addr_phase = 1;
				dev_req_grant = 1;
				
				// Set the constant value to generate INCREMENT_ZERO_PUSLE and increment MA
				constant_value = 1;
				
				// Increment and read into MA
				latch_ma = 1;
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_MA;
				
				// Get next step
				if (data_chan_request && !dma_request) {
					next_step = STEP_SRV_DRQ_PTR_READ;
				} else {
					next_step = STEP_SRV_FETCH_IGDV;
				}
				break;
				
			// Core is read at MA and written to MB, OB.
			// 1 -> DEV_REQ_GRANT
			// CORE[MA] -> OB, MB
			// STEP_SRV_DRQ_PTR_INC -> NEXT
			case STEP_SRV_DRQ_PTR_READ:
			
				// Raise device request grant
				dev_req_grant = 1;
			
				// Setup core read
				bus_output_select = BUS_SELECT_CORE;
				select_pc_ma = ADDR_SELECT_MA;
				
				// Latch OB, MB
				latch_ob = 1;
				latch_mb = 1;
			
				next_step = STEP_SRV_DRQ_PTR_INC;
				break;
				
			// Value in MB, OB incremented and written back to core at MA and MA
			// 1 -> DEV_REQ_GRANT
			// EXT_ON -> ADDR_REG_MODE
			// (OB OR MB) + 1 -> CORE[MA], MA
			// STEP_SRV_DRQ_DATA_READ -> NEXT
			case STEP_SRV_DRQ_PTR_INC:
			
				// Raise device request grant
				dev_req_grant = 1;
			
				// Setup ALU to increment
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;
				alu_select_ones = 1;
				
				// Write MA and CORE[MA]
				address_register_mode = ADDR_REG_MODE_EXT_ON;
				latch_ma = 1;
				write_core = 1;
			
				next_step = STEP_SRV_DRQ_DATA_READ;
				break;
				
			// Core is read at MA and written to WRTBK
			// 1 -> DEV_REQ_GRANT
			// CORE[MA] -> WRTBK
			// STEP_SRV_DRQ_DATA_WRITE -> NEXT
			case STEP_SRV_DRQ_DATA_READ:
			
				// Raise device request grant
				dev_req_grant = 1;

				// Setup core read
				bus_output_select = BUS_SELECT_CORE;
				select_pc_ma = ADDR_SELECT_MA;
				
				// Write to writeback
				latch_wrtbk = 1;
				
				next_step = STEP_SRV_DRQ_DATA_WRITE;
				break;
				
			// External value written to core at MA. "DEV_REQ_GRANT" reset
			// 1 -> DEV_REQ_GRANT
			// EXTERNAL -> CORE[MA]
			// STEP_SRV_FETCH_IGDV -> NEXT
			case STEP_SRV_DRQ_DATA_WRITE:
			
				// Raise device request grant
				dev_req_grant = 1;
			
				// Read from external
				bus_output_select = BUS_SELECT_EXTERNAL;
			
				// Setup core write
				select_pc_ma = ADDR_SELECT_MA;
				write_core = 1;
			
				next_step = STEP_SRV_FETCH_IGDV;
				break;
				
			// Store the PC in MB, OB for later use
			// PC -> MB, OB
			// STEP_SRV_IRQ_WRITE_PC -> NEXT
			case STEP_SRV_IRQ_SAVE_PC:
			
				// Put the contents of PC onto the bus
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_PC;
				
				// Store on MB, OB
				latch_mb = 1;
				latch_ob = 1;
				
				next_step = STEP_SRV_IRQ_WRITE_PC;
				break;
				
			// Store the contents of MB, OB into core
			// (OB OR MB) -> CORE[MA]
			//  1 -> INTERRUPT_DETECT
			// STEP_SRV_IRQ_MA_PC_INC -> NEXT
			case STEP_SRV_IRQ_WRITE_PC:
			
				// Put the ALU onto the bus
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;
				
				// Write to core
				select_pc_ma = ADDR_SELECT_MA;
				write_core = 1;
				latch_mb = 1;
				
				// Raise interrupt detect pulse
				interrupt_detect = 1;
			
				next_step = STEP_SRV_IRQ_MA_PC_INC;
				break;
				
			// Put MA + 1 into PC
			// EXT_ON -> ADDR_REG_MODE
			// MA + 1 -> PC
			// STEP_SRV_FETCH -> NEXT 
			case STEP_SRV_IRQ_MA_PC_INC:
			
				// Put MA + 1 onto the bus
				bus_output_select = BUS_SELECT_CROSS;
				select_pc_ma = ADDR_SELECT_MA;
				constant_value = 1;
				
				// Latch into PC
				address_register_mode = ADDR_REG_MODE_EXT_ON;
				latch_pc = 1;
			
				next_step = STEP_SRV_FETCH_IGDV;
				break;
				
			// Conditionally clear MQ
			// IF CLEAR_MQ:
			//  0 -> MQ
			// STEP_EAE_SET_AC_SIGN -> NEXT
			case STEP_SRV_EAE_CLEAR_MQ:
			
				// Set the bus to 0
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_CLEAR;
				
				// Conditionallty latch MQ
				if (eae_clear_mq) {
					latch_mq = 1;
				}
				
				next_decode_mode = DECODE_MODE_EAE;
				next_step = STEP_EAE_SET_AC_SIGN;
				break;
				
				
			// Check if we need to complement MQ
			// If so load OB with 0777777
			// Otherwise goto STEP_SRV_EAE_OR_LOAD
			// IF EAE_COMP_MQ:
			//  0777777 -> OB
			//  STEP_SRV_EAE_COMP_LATCH -> NEXT
			// GOTO STEP_SRV_EAE_OR_LOAD
			case STEP_SRV_EAE_COMP_LOAD:
			
				if (eae_comp_mq) {
					
					// Set bus to 0777777
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_PRESET;
					
					// Latch OB
					latch_ob = 1;
					
					next_step = STEP_SRV_EAE_COMP_LATCH;
					break;
				}
				
				// Fall through to STEP_SRV_EAE_LOAD

			// Check if we need to OR together AC and MQ
			// If so load OB with AC
			// Otherwise goto STEP_SRV_EAE_SC_LOAD
			// IF EAE_OR_AC_SC:
			//  AC -> OB
			//  STEP_SRV_EAE_OR_LATCH -> NEXT
			// GOTO STEP_SRV_EAE_SC_LOAD
			case STEP_SRV_EAE_OR_LOAD:
			
				if (eae_or_ac_mq) {

					// Set bus to AC
					bus_output_select = BUS_SELECT_AC;

					// Latch OB
					latch_ob = 1;

					next_step = STEP_SRV_EAE_OR_LATCH;
					break;
				}

				// Fall through to STEP_SRV_EAE_SC_LOAD

			// Check if we need to OR together AC and SC
			// If so load OB with AC
			// Otherwise EAE setup command is complete
			// IF EAE_OR_AC_SC:
			//  AC -> OB
			//  STEP_SRV_EAE_OR_LATCH -> NEXT
			// STEP_SRV_FETCH -> NEXT
			case STEP_SRV_EAE_SC_LOAD:

				if (eae_or_ac_sc) {

					// Set bus to AC
					bus_output_select = BUS_SELECT_AC;

					// Latch OB
					latch_ob = 1;

					next_step = STEP_SRV_EAE_SC_LOAD_SC;
					break;
				}

				// Setup done, go to fetch
				next_step = STEP_SRV_FETCH;
				break;
				
			// Perform the MQ complement, put it in MQ
			// (OB OR MB) -> MQ
			// IF EAE_OR_AC_SC OR EAE_OR_AC_MQ:
			//  STEP_SRV_EAE_OR_LOAD -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH -> NEXT
			case STEP_SRV_EAE_COMP_LATCH:

				// Set bus to ALU
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_XOR;

				// Latch into MQ
				latch_mq = 1;

				if (eae_or_ac_mq || eae_or_ac_sc) {
					next_step = STEP_SRV_EAE_OR_LOAD;
				} else {
					next_step = STEP_SRV_FETCH;
				}
				break;

			// Perform the AC OR MQ, put it in AC
			// (OB OR MB) -> AC
			// IF EAE_OR_AC_SC:
			//  STEP_SRV_EAE_SC_LOAD_SC -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH -> NEXT
 			case STEP_SRV_EAE_OR_LATCH:

				// Set bus to ALU
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;

				// Latch into AC
				latch_ac = 1;

				if (eae_or_ac_sc) {
					next_step = STEP_SRV_EAE_SC_LOAD_SC;
				} else {
					next_step = STEP_SRV_FETCH;
				}
				break;

			// Load MB with SC
			// SC -> MB
			// STEP_SRV_EAE_SC_LATCH -> NEXT
			case STEP_SRV_EAE_SC_LOAD_SC:

				// Set bus to SC
				bus_output_select = BUS_SELECT_STEP;

				// Latch into MB
				latch_mb = 1;

				next_step = STEP_SRV_EAE_SC_LATCH;
				break;

			// Perform AC OR SC, put it in AC
			// (OB OR MB) -> AC
			// STEP_SRV_FETCH -> NEXT
			case STEP_SRV_EAE_SC_LATCH:

				// Set bus to ALU
				bus_output_select = BUS_SELECT_ALU;
				alu_op_select = ALU_OR;

				// Latch into AC
				latch_ac = 1;

				next_step = STEP_SRV_FETCH;
				break;
				
			// Check if SC = 0
			// Put bit 0 of MQ into FLAG_LINK
			// While we are doing that, move AC into OB
			// AC -> OB
			// OB[0] -> FLAG_LINK
			// IF FLAG_STEP_ZERO:
			//  STEP_EAE_MUL_CHACS -> NEXT
			// ELSE:
			//  STEP_EAE_MUL_SC_INC -> NEXT
			case STEP_SRV_MUL_MQ_CHECK:
			
				// Transfer AC to OB
				bus_output_select = BUS_SELECT_AC;
				latch_ob = 1;

				// We will also put bit 0 of OB into FLAG_LINK
				alu_op_select = ALU_SHIFT_RAR;
				alu_link_select = ALU_LINK_SHIFT;
				
				if (flag_step_zero) {
					next_step = STEP_EAE_MUL_CHACS;
					next_decode_mode = DECODE_MODE_EAE;
				} else {
					next_step = STEP_EAE_MUL_SC_INC;
					next_decode_mode = DECODE_MODE_EAE;
				}
				break;
				
			// Shift MQ, quotent bit not set
			// Re-complement link bit if we are on the last loop
			// OB << 1 -> MQ, OB
			// IF FLAG_STEP_ZERO:
			//  !FLAG_LINK -> FLAG_LINK
			// ELSE:
			//  OB << 1 -> FLAG_LINK
			// STEP_SRV_DIV_AC_LOAD -> NEXT
			case STEP_SRV_DIV_MQ_SHIFT:
			
				// Perform left shift on MQ
				bus_output_select = BUS_SELECT_ALU;
				alu_select_shifter = 1;
				alu_op_select = ALU_SHIFT_RAL;
				
				// Put it in MQ and OB
				latch_ob = 1;
				latch_mq = 1;
				
				if (flag_step_zero) {
					alu_link_select = ALU_LINK_COMP;
				} else {
					alu_link_select = ALU_LINK_SHIFT;
				}
				next_step = STEP_SRV_DIV_AC_LOAD;
				break;
				
			// Shift MQ, quotent bit set
			// Re-complement link bit if we are on the last loop
			// OB << 1 -> MQ, OB
			// IF FLAG_STEP_ZERO:
			//  !FLAG_LINK -> FLAG_LINK
			// ELSE:
			//  OB << 1 -> FLAG_LINK
			// STEP_SRV_DIV_AC_LOAD_Q -> NEXT
			case STEP_SRV_DIV_MQ_SHIFT_Q:
			
				// Perform left shift on MQ
				bus_output_select = BUS_SELECT_ALU;
				alu_select_shifter = 1;
				alu_op_select = ALU_SHIFT_RAL;
				
				// Put it in MQ and OB
				latch_ob = 1;
				latch_mq = 1;
				
				if (flag_step_zero) {
					alu_link_select = ALU_LINK_COMP;
				} else {
					alu_link_select = ALU_LINK_SHIFT;
				}
				next_step = STEP_SRV_DIV_AC_LOAD_Q;
				break;
				
			// Load AC into OB, quotent bit not set
			// Decide if we are going to loop again or not
			// AC -> OB
			// IF FLAG_STEP_ZERO:
			//  STEP_EAE_DIV_CHACS -> NEXT
			// ELSE:
			//  STEP_EAE_DIV_AC_SHIFT -> NEXT
			case STEP_SRV_DIV_AC_LOAD:
			
				// Load AC into OB
				bus_output_select = BUS_SELECT_AC;
				latch_ob = 1;
				
				// Decide next step
				next_decode_mode = DECODE_MODE_EAE;
				if (flag_step_zero) {
					next_step = STEP_EAE_DIV_CHACS;
				} else {
					next_step = STEP_EAE_DIV_AC_SHIFT;
				}
				break;
				
			// Load AC into OB, quotent bit set
			// Decide if we are going to loop again or not
			// AC -> OB
			// IF FLAG_STEP_ZERO:
			//  STEP_EAE_DIV_ADD_FIN -> NEXT
			// ELSE:
			//  STEP_EAE_DIV_AC_SHIFT_Q -> NEXT
			case STEP_SRV_DIV_AC_LOAD_Q:
			
				// Load AC into OB
				bus_output_select = BUS_SELECT_AC;
				latch_ob = 1;
				
				// Decide next step
				next_decode_mode = DECODE_MODE_EAE;
				if (flag_step_zero) {
					next_step = STEP_EAE_DIV_ADD_FIN;
				} else {
					next_step = STEP_EAE_DIV_AC_SHIFT_Q;
				}
				break;
				
			// Perform left shift on AC
			// OB << 1 -> AC, OB
			// IF FLAG_STEP_ZERO:
			//  STEP_EAE_NORM_LINK_REST -> NEXT
			// ELSE: 
			//  STEP_EAE_NORM_GETBIT_A -> NEXT
			case STEP_SRV_NORM_AC_SHIFT:

				// Do left shift
				bus_output_select = BUS_SELECT_ALU;
				alu_select_shifter = 1;
				alu_op_select = ALU_SHIFT_RAL;
				
				// Put it in AC and OB
				latch_ac = 1;
				latch_ob = 1;

				next_decode_mode = DECODE_MODE_EAE;
				if (flag_step_zero) {
					next_step = STEP_EAE_NORM_LINK_REST;
				} else {
					next_step = STEP_EAE_NORM_GETBIT_A;
				}
				break;
				
			// Check SC, if SC = 0 then do fetch next
			// Otherwise shift AC right once
			// IF FLAG_STEP_ZERO:
			//  STEP_SRV_FETCH -> NEXT
			// ELSE:
			//  OB >> 1 -> AC, OB, FLAG_LINK
			//  STEP_EAE_LRS_MQ_LOAD -> NEXT
			case STEP_SRV_LRS_AC_SHIFT:
			
				if (flag_step_zero) {
					// We are done
					next_step = STEP_SRV_FETCH;
				} else {
					// Do a right shift
					bus_output_select = BUS_SELECT_ALU;
					alu_select_shifter = 1;
					alu_op_select = ALU_SHIFT_RAR;
					alu_link_select = ALU_LINK_SHIFT;
					
					// Put it in AC and OB
					latch_ac = 1;
					latch_ob = 1;
					
					next_decode_mode = DECODE_MODE_EAE;
					next_step = STEP_EAE_LRS_MQ_LOAD;
				}
				break;
				
			// Check SC, if SC = 0 then do fetch next
			// Otherwise shift MQ left once
			// IF FLAG_STEP_ZERO:
			//  STEP_SRV_FETCH -> NEXT
			// ELSE:
			//  OB << 1 -> MQ, OB, FLAG_LINK
			//  STEP_EAE_LLS_MQ_LOAD -> NEXT
			case STEP_SRV_LLS_MQ_SHIFT:
			
				if (flag_step_zero) {
					// We are done
					next_step = STEP_SRV_FETCH;
				} else {
					// Do a right shift
					bus_output_select = BUS_SELECT_ALU;
					alu_select_shifter = 1;
					alu_op_select = ALU_SHIFT_RAL;
					alu_link_select = ALU_LINK_SHIFT;
					
					// Put it in MQ and OB
					latch_mq = 1;
					latch_ob = 1;
					
					next_decode_mode = DECODE_MODE_EAE;
					next_step = STEP_EAE_LLS_AC_LOAD;
				}
				break;
				
			// Check SC, if SC = 0 then do fetch next
			// Otherwise increment SC
			// IF FLAG_STEP_ZERO:
			//  STEP_SRV_FETCH -> NEXT
			// ELSE:
			//  SC + 1 -> SC
			//  STEP_EAE_ALS_AC_SHIFT -> NEXT
			case STEP_SRV_ALS_SC_CHECK:
			
				if (flag_step_zero) {
					// We are done
					next_step = STEP_SRV_FETCH;
				} else {
					
					// Increment SC
					constant_value = 1;
					latch_step = 1;
					
					next_decode_mode = DECODE_MODE_EAE;
					next_step = STEP_EAE_ALS_AC_SHIFT;
				}
				break;

			default:
				// Service step not implemented, go fetch another one
				console.log("Warning: We tried to execute an unimplemented service step!");
				next_decode_mode = DECODE_MODE_SERVICE;
				next_step = STEP_SRV_FETCH;
				break;
				
		}
		
		// Build the next state
		next_state = next_step & 077;
	} 
	else if (decode_mode == DECODE_MODE_INSTRUCTION) {
		// Decode an instruction
		let step = getbit(input, 0, 3);
		let ir_14 = getbit(input, 3, 1);
		let indirect = getbit(input, 4, 1);
		let opcode = getbit(input, 5, 4);
		let rest_pending = getbit(input, 9, 1);
		let flag_maai = getbit(input, 10, 1);
		
		//console.log("Opcode: " + opcode + ", Step: " + step);
		if (doTrace && enableUcTrace) {
			console.log("Decode ISR Opcode: " + opcode + ", Step: " + step);
		}
		
		// Execute instructions here
		
		// Many instructions allow for "indirect addressing"
		// We will process that here
		if (INDIRECTABLE.includes(opcode)) {
			switch (step) {
				// Step 1: Check indirection. If not, skip this step and fall to the next step
				// If it is indirect, fetch the new MA from core
				// If it's indexed it goes in MA
				// Otherwise it goes into OB, MB
				// IF INDIR:
				//  IF FLAG_MAAI:
				//   FORCE_ZERO -> ADDR_REG_MODE
				//	 CORE[MA] -> OB, MB, WRTBK
				//	 STEP_ISR_INDEX_INC -> NEXT
				//  ELSE:
				//   CORE[MA] -> MA, OB, MB
				//   STEP_ISR_INDIR_COMPLETE -> NEXT
				// ELSE:
				//  GOTO STEP_ISR_INDEX_INC
				case STEP_ISR_EXECUTE_BEGIN:
					if (indirect) {
						if (flag_maai) {
							
							// Fetch contents of memory from indirect indirect
							// Make sure we get it from the zero page
							bus_output_select = BUS_SELECT_CORE;
							address_register_mode = ADDR_REG_MODE_FORCE_ZERO;
							select_pc_ma = ADDR_SELECT_MA;
							
							// Place it in OB and MB
							latch_ob = 1;
							latch_mb = 1;
							
							// Increment the address next cycle
							next_step = STEP_ISR_INDEX_INC;
							break;
						} else {
							
							// Fetch contents of memory from indirect address
							bus_output_select = BUS_SELECT_CORE;
							select_pc_ma = ADDR_SELECT_MA;
							
							// Place it in MA, OB, and MB
							latch_ma = 1;
							latch_ob = 1;
							latch_mb = 1;
							
							// Place it in writeback too
							latch_wrtbk = 1;
							
							next_step = STEP_ISR_INDIR_COMPLETE;
							break;
						}
					} else {
						// Fall to STEP_ISR_INDIR_COMPLETE
						step = STEP_ISR_INDIR_COMPLETE;
					}
					
				// Step 2: Increment the value fetched in step 1, and store it in CORE[MA] / MA
				// Only do something if we are using the autoincrement functionality
				// IF INDIR AND FLAG_MAAI:
				//  (OB OR MB) + 1 -> CORE[MA], MA, OB, MB, WRTBK
				//  NEXT -> STEP_ISR_INDIR_COMPLETE
				// ELSE:
				//  GOTO STEP_ISR_INDIR_COMPLETE
				case STEP_ISR_INDEX_INC:
					if (indirect && flag_maai) {
						// Increment the contents of MB
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_OR;
						alu_select_ones = 1;
						
						// Place the result of the ALU in core, MA, OB, and MB
						select_pc_ma = ADDR_SELECT_MA;
						address_register_mode = ADDR_REG_MODE_FORCE_ZERO;
						write_core = 1;
						latch_ma = 1;
						latch_ob = 1;
						latch_mb = 1;
						latch_wrtbk = 1;
						
						next_step = STEP_ISR_INDIR_COMPLETE;
					} else {
						// Fall to STEP_ISR_INDIR_COMPLETE
						step = STEP_ISR_INDIR_COMPLETE;
					}
			
					
				default:
					break;
			}
		}
		
		switch (opcode)  {
			case OPCODE_CAL:
				// Call subroutine
				switch (step) {
					
					// Load in 020 to MA and prepare to save PC
					// 020 -> MA
					// IF INDIRECT:
					//  STEP_ISR_CAL_INDIR -> NEXT
					// ELSE:
					//  STEP_ISR_CAL_PC_MB
					case STEP_ISR_EXECUTE_BEGIN:
						// Put 020 on the bus
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_CLEAR;
						constant_value = 1;
						
						// Store MA
						latch_ma = 1;
						
						// Do we need to indirect?
						if (indirect) {
							next_step = STEP_ISR_CAL_INDIR;
						} else {
							next_step = STEP_ISR_CAL_PC_MB;
						}
						
						break;
						
					// Perform indirection on MA
					// CORE[MA] -> MA, MB
					// STEP_ISR_CAL_PC_MB -> NEXT
					case STEP_ISR_CAL_INDIR:
						// Fetch contents of memory from indirect address
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;
						
						// Place it in MA and MB
						latch_ma = 1;
						latch_mb = 1;
						
						// We have completed the indirection
						next_step = STEP_ISR_CAL_PC_MB;
						break;
						
					// Store the program counter in MB, OB
					// PC -> MB, OB
					// STEP_ISR_CAL_PC_STORE -> NEXT
					case STEP_ISR_CAL_PC_MB:
						// Put the contents of PC onto the bus
						bus_output_select = BUS_SELECT_CROSS;
						select_pc_ma = ADDR_SELECT_PC;
						
						// Store on MB, OB
						latch_mb = 1;
						latch_ob = 1;
						
						// We can now store the PC
						next_step = STEP_ISR_CAL_PC_STORE;
						break;
						
					// Store the contents of MB, OB into core
					// (OB OR MB) -> CORE[MA]
					// STEP_ISR_CAL_MA_PC -> NEXT
					case STEP_ISR_CAL_PC_STORE:
						// Put the ALU onto the bus
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_OR;
						
						// Write to core
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						latch_mb = 1;
						
						// Finally, put MA + 1 into PC
						next_step = STEP_ISR_CAL_MA_PC;
						break;
						
					// Put MA + 1 into PC
					// MA + 1 -> PC
					// STEP_SRV_FETCH -> NEXT 
					case STEP_ISR_CAL_MA_PC:
						// Put MA + 1 onto the bus
						bus_output_select = BUS_SELECT_CROSS;
						select_pc_ma = ADDR_SELECT_MA;
						constant_value = 1;
						
						// Latch into PC
						latch_pc = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
						
					
				}
				break;
				
			case OPCODE_DZM:
				// Deposit Zero
				switch (step) {
					
					// Place 0 into the memory location pointed to by MA
					// 0 -> CORE[MA]
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_INDIR_COMPLETE:
						
						// Put 0 onto the bus
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_CLEAR;
						
						// Setup core write
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						latch_mb = 1;

						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;

				}
				break;
				
			case OPCODE_DAC:
				// Deposit AC
				switch (step) {
					
					// Place AC into the memory location pointed to by MA
					// AC -> CORE[MA]
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_INDIR_COMPLETE:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Setup core write
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						latch_mb = 1;

						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;

				}
				break;
				
			case OPCODE_JMS:
				// Jump subroutine
				switch (step) {
					
					// Store to program counter in MB, OB
					// PC -> MB, OB
					// STEP_ISR_JMS_PC_STORE -> NEXT
					case STEP_ISR_INDIR_COMPLETE:
						// Put the contents of PC onto the bus
						bus_output_select = BUS_SELECT_CROSS;
						select_pc_ma = ADDR_SELECT_PC;
						
						// Store on MB, OB
						latch_mb = 1;
						latch_ob = 1;
						
						// We can now store the PC
						next_step = STEP_ISR_JMS_PC_STORE;
						break;
						
					// Store the contents of MB, OB into core
					// (OB OR MB) -> CORE[MA]
					// STEP_ISR_JMS_MA_PC -> NEXT
					case STEP_ISR_JMS_PC_STORE:
						// Put the ALU onto the bus
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_OR;
						
						// Write to core
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						latch_mb = 1;
						
						// Finally, put MA + 1 into PC
						next_step = STEP_ISR_JMS_MA_PC
						break;
						
					// Put MA + 1 into PC
					// MA + 1 -> PC
					// STEP_SRV_FETCH -> NEXT 
					case STEP_ISR_JMS_MA_PC:
						// Put MA + 1 onto the bus
						bus_output_select = BUS_SELECT_CROSS;
						select_pc_ma = ADDR_SELECT_MA;
						constant_value = 1;
						
						// Latch into PC
						latch_pc = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_LAC:
				// Load AC
				switch (step) {
					
					// Place memory location pointed to by MA into AC
					// CORE[MA] -> AC
					// STEP_SRV_FETCH -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch AC
						latch_ac = 1;
						latch_mb = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_XOR:
				// XOR
				switch (step) {
				
					// Place CORE[MA] into MB
					// CORE[MA] -> MB
					// STEP_ISR_XOR_AC_OB -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch MB
						latch_mb = 1;
						
						next_step = STEP_ISR_XOR_AC_OB;
						break;
						
					// Place AC into OB
					// AC -> OB
					// STEP_ISR_XOR_LATCH -> NEXT
					case STEP_ISR_XOR_AC_OB:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_XOR_LATCH;
						break;
						
					// Perform the ALU operation and store in AC
					// (MB XOR OB) -> AC
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_XOR_LATCH:
					
						// Perform the ALU operation
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_XOR;
						
						// Latch AC
						latch_ac = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_ADD:
				// ADD (One's Compement)
				switch (step) {
				
					// Place CORE[MA] into MB
					// CORE[MA] -> MB
					// STEP_ISR_ADD_AC_OB -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch MB
						latch_mb = 1;
						
						next_step = STEP_ISR_ADD_AC_OB;
						break;
						
					// Place AC into OB
					// AC -> OB
					// STEP_ISR_ADD_LATCH -> NEXT
					case STEP_ISR_ADD_AC_OB:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_ADD_LATCH;
						break;
						
					// Perform the ALU operation and store in AC
					// (MB ADD OB) -> AC, OB
					// LINK_ARITH -> FLAG_LINK
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_ADD_LATCH:
					
						// Perform the ALU operation
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_ADD;
						alu_select_ones = 1;
						alu_link_select = ALU_LINK_ARITH;
						
						// Latch AC
						latch_ac = 1;
						latch_ob = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_TAD:
				// ADD (Twos's Compement)
				switch (step) {
				
					// Place CORE[MA] into MB
					// CORE[MA] -> MB
					// STEP_ISR_TAD_AC_OB -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch MB
						latch_mb = 1;
						
						next_step = STEP_ISR_TAD_AC_OB;
						break;
						
					// Place AC into OB
					// AC -> OB
					// STEP_ISR_TAD_LATCH -> NEXT
					case STEP_ISR_TAD_AC_OB:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_TAD_LATCH;
						break;
						
					// Perform the ALU operation and store in AC
					// (MB ADD OB) -> AC, OB
					// LINK_ARITH -> L
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_TAD_LATCH:
					
						// Perform the ALU operation
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_ADD;
						alu_link_select = ALU_LINK_ARITH;
						
						// Latch AC and OB
						latch_ac = 1;
						latch_ob = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_XCT:
				// Execute instruction
				switch (step) {
					
					// Fetch using MA instead of PC
					// EXT_OFF -> ADDR_REG_MODE
					// CORE[PC] -> IR, MA
					// STEP_ISR_XCT_NULL -> NEXT
					case STEP_ISR_INDIR_COMPLETE:
						
						// Read from core, put it in IR, MA, and MB
						address_register_mode = ADDR_REG_MODE_EXT_OFF;
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;
						
						// Latch IR and MA
						latch_ir = 1;
						latch_ma = 1;
						latch_mb = 1;
						latch_ob = 1;
						
						next_step = STEP_ISR_XCT_NULL;
						break;
						
					// Do nothing to let the fetched instruction propagate
					case STEP_ISR_XCT_NULL:
						next_step = STEP_ISR_EXECUTE_BEGIN;
						break;
				}
				break;
				
			case OPCODE_ISZ:
				// Increment and skip if zero
				switch (step) {
					
					// Store CORE[MA] into OB, MB
					// CORE[MA] -> OB, MB
					// STEP_ISR_ISZ_INC -> NEXT
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch OB, MB
						latch_ob = 1;
						latch_mb = 1;
						
						next_step = STEP_ISR_ISZ_INC;
						break;
						
					// Increment OB, MB and store
					// (OB OR MB) + 1 -> CORE[MA], OB
					// STEP_ISR_ISZ_NULL -> NEXT
					case STEP_ISR_ISZ_INC:
					
						// Setup ALU to increment
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_OR;
						alu_select_ones = 1;
						
						// Setup core write and OB
						select_pc_ma = ADDR_SELECT_MA;
						write_core = 1;
						latch_mb = 1;
						latch_ob = 1;
						
						next_step = STEP_ISR_ISZ_NULL;
						break;
						
					// Do nothing
					// STEP_SRV_SKIP_ZERO -> NEXT
					case STEP_ISR_ISZ_NULL:
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_SKIP_ZERO
						break;
						
				}
				break;
				
			case OPCODE_AND:
				// AND
				switch (step) {
				
					// Place CORE[MA] into MB
					// CORE[MA] -> MB
					// STEP_ISR_AND_AC_OB -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch MB
						latch_mb = 1;
						
						next_step = STEP_ISR_AND_AC_OB;
						break;
						
					// Place AC into OB
					// AC -> OB
					// STEP_ISR_AND_LATCH -> NEXT
					case STEP_ISR_AND_AC_OB:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_AND_LATCH;
						break;
						
					// Perform the ALU operation and store in AC
					// (MB AND OB) -> AC
					// STEP_SRV_FETCH -> NEXT
					case STEP_ISR_AND_LATCH:
					
						// Perform the ALU operation
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_AND;
						
						// Latch AC
						latch_ac = 1;
						
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
				}
				break;
				
			case OPCODE_SAD:
				// Skip if AC different
				switch (step) {
				
					// Place CORE[MA] into MB
					// CORE[MA] -> MB
					// STEP_ISR_SAD_AC_OB -> NEXT 
					case STEP_ISR_INDIR_COMPLETE:
					
						// Put the contents of core onto the bus
						bus_output_select = BUS_SELECT_CORE;
						select_pc_ma = ADDR_SELECT_MA;

						// Latch MB
						latch_mb = 1;
						
						next_step = STEP_ISR_SAD_AC_OB;
						break;
						
					// Place AC into OB
					// AC -> OB
					// STEP_ISR_SAD_LATCH -> NEXT
					case STEP_ISR_SAD_AC_OB:
						
						// Put AC onto the bus
						bus_output_select = BUS_SELECT_AC;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_SAD_LATCH;
						break;
						
					// Perform the ALU operation and store in OB
					// (MB XOR OB) -> OB
					// STEP_ISR_SAD_NULL -> NEXT
					case STEP_ISR_SAD_LATCH:
					
						// Perform the ALU operation
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_XOR;
						
						// Latch OB
						latch_ob = 1;
						
						next_step = STEP_ISR_SAD_NULL;
						break;
						
					// Do nothing
					// STEP_SRV_SKIP_NOT_ZERO -> NEXT
					case STEP_ISR_SAD_NULL:
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_SKIP_NOT_ZERO
						break;
				}
				break;
				
			case OPCODE_JMP:
				// Skip if AC different
				switch (step) {
					// Optional restore operations

					case STEP_ISR_INDIR_COMPLETE:
					
						// Setup ALU mode
						// We want to get L from the shifter (RAL), but maintain the value on OB
						// Thankfully, the OR operation shares the lower 2 bits for the operation code
						// IF INDIR:
						//  1 -> JMP_I_DETECT:
						// IF INDIR AND REST_PENDING:
						//  OB[17] -> L
						//  STEP_JMP_LOAD_PC -> NEXT
						// ELSE
						//  GOTO STEP_JMP_LOAD_PC
						
						
						if (indirect) {
							jmp_i_detect = 1;
						}
						
						if (indirect && rest_pending) {
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_OR;
							alu_link_select = ALU_LINK_SHIFT;

							// Latch OB to "lock in" the new value of L
							latch_ob = 1;

							//  Now move onto loading the PC
							next_step = STEP_JMP_LOAD_PC;
							break;
						} else {
							step = STEP_JMP_LOAD_PC;
						}
						
						
					// Perform the jump with the fetched value
					// If it's not indirect, force disabling of extended memory mode
					// IF !INDIR
					//  EXT_OFF -> ADDR_REG_MODE
					// (OB OR MB) -> PC
					// STEP_SRV_FETCH -> NEXT
					case STEP_JMP_LOAD_PC:
					
						// Setup ALU mode
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_OR;
						
						// Setup the desired addressing mode
						if (!indirect) {
							address_register_mode = ADDR_REG_MODE_EXT_OFF;
						}
						
						// Latch PC
						latch_pc = 1;
					
						// We are done
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_FETCH;
						break;
					
				}
				break;
				
			case OPCODE_OPR:
				// Operate instruction
				switch (step) {
					// Either transfer AC into OB, or perform LAW
					// IF INDIR:
					//  (OB OR MB) -> AC
					//  STEP_SRV_FETCH -> NEXT
					// ELSE:
					//  AC -> OB
					//  STEP_ISR_OPR_PRESET_MB -> NEXT
					case STEP_ISR_EXECUTE_BEGIN:
					
						if (indirect) {
							// Do LAW
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_OR;
							
							// Latch AC
							latch_ac = 1;
							
							// We are done
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
						} else {
							// Normal OPR
							bus_output_select = BUS_SELECT_AC;
							
							// Latch OB
							latch_ob = 1;
							
							next_step = STEP_ISR_OPR_PRESET_MB;
							break;
						}
						
					// Preset and MB register incase we want to invert AC
					// 0777777 -> MB
					// STEP_ISR_OPR_STAGE_ONE -> NEXT
					case STEP_ISR_OPR_PRESET_MB:
						// Put 0777777 on the bus
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_PRESET;
						
						// Latch MB
						latch_mb = 1;
						
						// Do the first stage of the OPeRate
						next_decode_mode = DECODE_MODE_OPERATE;
						next_step = STEP_OPR_STAGE_ONE;
						break;
						
					// Put the switch register into MB
					// SW -> MB
					// STEP_OPR_STAGE_TWO -> NEXT
					case STEP_ISR_OPR_SWR_MB:
						// Put the switch register on the bus
						bus_output_select = BUS_SELECT_SWR;
						
						// Latch MB
						latch_mb = 1;
						
						// Do the second stage of the OPeRate
						next_decode_mode = DECODE_MODE_OPERATE;
						next_step = STEP_OPR_STAGE_TWO;
						break;
				}
				break;

			case OPCODE_IOT:
				// IO transfer instruction
				switch (step) {
					// Check if IR bit `14 (IOT instruction AC clear flag) is set
					// If so, place AC in OB + WRTBK
					// Place MA on the address bus so all the device address decoders and begin
					// MA -> ADDRESS BUS
					// STEP_SRV_IOT_PHASE_ONE -> NEXT
					case STEP_ISR_EXECUTE_BEGIN:
					
						// Latch OB and WRTBK
						latch_ob = 1;
						latch_wrtbk = 1;
						if (ir_14) {
							// Set the bus to 0
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_CLEAR;
						} else {
							// Set the bus to AC
							bus_output_select = BUS_SELECT_AC;
						}
						
						// We need MA on the address bus, the devices will start address decoding using it
						select_pc_ma = ADDR_SELECT_MA;
						
						next_decode_mode = DECODE_MODE_SERVICE;
						next_step = STEP_SRV_IOT_PHASE_ONE;	
						break;
						
						
				}
				break;
				
			case OPCODE_EAE:
				// Extended arithmetic instruction
				switch (step) {
					
					// Load AC into OB for AC['0] -> L shift
					// Also check if we need to in the first place
					// If not, skip directly to the MQ clear check
					// AC -> OB
					// IF INDIR:
					//	STEP_ISR_EAE_SET_LINK -> NEXT
					// ELSE:
					//  STEP_SRV_EAE_CLEAR_MQ -> NEXT
					case STEP_ISR_EXECUTE_BEGIN:
					
						// Copy AC to OB
						bus_output_select = BUS_SELECT_AC;
						latch_ob = 1;
					
						if (indirect) {
							next_step = STEP_ISR_EAE_SET_LINK;
						} else {
							next_step = STEP_SRV_EAE_CLEAR_MQ;
							next_decode_mode = DECODE_MODE_SERVICE;
						}
						break;
						
					// OB << 1 -> OB
					// LINK_SHIFT -> FLAG_LINK
					// STEP_SRV_EAE_CLEAR_MQ -> NEXT
					case STEP_ISR_EAE_SET_LINK:
					
						// Prepare RAL shift
						alu_op_select = ALU_SHIFT_RAL;
						alu_link_select = ALU_LINK_SHIFT;
					
						// Put it in OB so the flag updates
						latch_ob = 1;

						next_step = STEP_SRV_EAE_CLEAR_MQ;
						next_decode_mode = DECODE_MODE_SERVICE;
						break;
				}
				
				break;
				
			default:
				// Instruction not implemented, go fetch another one
				console.log("Warning: We tried to decode an unimplemented instruction!");
				next_decode_mode = DECODE_MODE_SERVICE;
				next_step = STEP_SRV_FETCH;
				break;
						
		}
		
		// Build the next state
		next_state = next_step & 077;
	} 
	else if (decode_mode == DECODE_MODE_OPERATE) {
		// Operate step decoding
		let step = getbit(input, 0, 1);
		let cma = getbit(input, 1, 1);
		let cml = getbit(input, 2, 1);
		let oas = getbit(input, 3, 1);
		let ral = getbit(input, 4, 1);
		let rar = getbit(input, 5, 1);
		let hlt = getbit(input, 6, 1);
		let arot = getbit(input, 7, 1);
		let cll = getbit(input, 8, 1);
		let cla = getbit(input, 9, 1);
		let flag_link = getbit(input, 10, 1);
		
		// There are only 2 actual states, but what the hell I'll use a switch anyways
		switch (step) {
			
			// Perform complements and clearning on AC / L
			// IF CLA:
			//  IF CMA:
			//   0777777 -> AC, OB
			//  ELSE:
			//   0 -> AC, OB
			// ELSE:
			//  IF CMA:
			//   (OB XOR MB) -> AC, OB
			//  ELSE:
			//   (OB AND MB) -> AC, OB
			// IF CLL:
			//  IF CML:
			//   1 -> FLAG_LINK
			//  ELSE:
			//   0 -> FLAG_LINK
			// ELSE:
			//   IF CML:
			//    !FLAG_LINK -> FLAG_LINK
			//   ELSE:
			//    FLAG_LINK -> FLAG_LINK
			// STEP_ISR_OPR_SWR_MB -> NEXT
			
			case STEP_OPR_STAGE_ONE:
				// Take in the output of the ALU
				bus_output_select = BUS_SELECT_ALU;
				
				// Put it into the AC and OB
				latch_ac = 1;
				latch_ob = 1;

				// Do AC stuff first
				if (cla) {
					// We are clearing the accumulator
					if (cma) {
						alu_op_select = ALU_PRESET;
					} else {
						alu_op_select = ALU_CLEAR;
					}
				} else {
					// Either complement or don't
					if (cma) {
						alu_op_select = ALU_XOR;
					} else {
						alu_op_select = ALU_AND;
					}
				}
				
				// Now set the link
				let invert_link = 0;
				if (cll) {
					// We are clearing the link flag
					if (cml) {
						invert_link = !flag_link;
					} else {
						invert_link = flag_link;
					}
				} else {
					invert_link = cml;
				}
				if (invert_link) 
					alu_link_select = ALU_LINK_COMP;
				
				// Execute the skip and switch load steps
				next_decode_mode = DECODE_MODE_SERVICE;
				next_step = STEP_SRV_SKIP_OPR;
				
				break;
				
			// Perform shift operations / do switch register OR operation
			// IF OAS:
			//  (OB OR MB) -> AC, OB
			// ELSE:
			//  IF RAL:
			//   LINK_SHIFT -> FLAG_LINK
			//   IF AROT:
			//    OB << 2 -> AC, OB
			//   ELSE:
			//    OB << 1 -> AC, OB
			//  IF RAR:
			//   LINK_SHIFT -> FLAG_LINK
			//   IF AROT:
			//    OB >> 2 -> AC, OB
			//   ELSE:
			//    OB >> 1 -> AC, OB
			// IF HALT:
			//  STEP_SRV_REFETCH -> NEXT
			// ELSE:
			//  STEP_SRV_FETCH -> NEXT
			case STEP_OPR_STAGE_TWO:
				// Take in the output of the ALU
				bus_output_select = BUS_SELECT_ALU;
				
				// We can do OAS and rotates, but not both
				if (oas) {
					latch_ac = 1;
					latch_ob = 1;
					alu_op_select = ALU_OR;
				} else {
					if (ral) {
						latch_ac = 1;
						latch_ob = 1;
						alu_select_shifter = 1;
						alu_link_select = ALU_LINK_SHIFT;
						if (arot) {
							alu_op_select = ALU_SHIFT_RTL;
						} else {
							alu_op_select = ALU_SHIFT_RAL;
						}
					}
					if (rar) {
						latch_ac = 1;
						latch_ob = 1;
						alu_select_shifter = 1;
						alu_link_select = ALU_LINK_SHIFT;
						if (arot) {
							alu_op_select = ALU_SHIFT_RTR;
						} else {
							alu_op_select = ALU_SHIFT_RAR;
						}
					}
				}
			
				// We are done
				if (hlt) {
					next_decode_mode = DECODE_MODE_SERVICE;
					next_step = STEP_SRV_REFETCH;
				} else {
					next_decode_mode = DECODE_MODE_SERVICE;
					next_step = STEP_SRV_FETCH;
				}
				break;
		}
		
		// Build the next state
		next_state = next_step & 077;
	} 
	else if (decode_mode == DECODE_MODE_EAE) {
		// Operate step decoding
		let step = getbit(input, 0, 6);
		let flag_link = getbit(input, 6, 1);
		
		
		if (step < 32) {
			// Primary EAE opcode execution
			let eae_opcode = getbit(input, 7, 3);
			let flag_link_init = getbit(input, 10, 1);
			
			if (doTrace && enableUcTrace) {
				console.log("Decode EAE ISR: " + eae_opcode + ", " + step);
			}

			// EAE opcode decoding
			switch (eae_opcode) {
				case EAE_OPCODE_SETUP:
				
					// EAE Setup steps
					switch (step) {
						
						// Load MQ into MB
						// MQ -> MB
						// STEP_SRV_EAE_COMP_LOAD -> NEXT
						case STEP_EAE_EXECUTE_BEGIN:
						
							// MQ -> MB
							bus_output_select = BUS_SELECT_MQ;
							latch_mb = 1;
						
							next_step = STEP_SRV_EAE_COMP_LOAD;
							next_decode_mode = DECODE_MODE_SERVICE;
							break;
						
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE setup step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
							
					}
					break;
				
				case EAE_OPCODE_NULL:

					// EAE NULL opcode steps
					// We do nothing here, just fetch the next instruction
					next_decode_mode = DECODE_MODE_SERVICE;
					next_step = STEP_SRV_FETCH;
					break;

				case EAE_OPCODE_MUL:

					// EAE multiply steps
					switch (step) {

						// Reset FLAG_LINK
						// Also put 0777777 into OB
						// 0 -> FLAG_LINK
						// STEP_EAE_COM_LOAD_MQ -> NEXT
						case STEP_EAE_EXECUTE_BEGIN:

							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;

							// Reset flag
							if (!flag_link) {
								alu_link_select = ALU_LINK_KEEP;
							} else {
								alu_link_select = ALU_LINK_COMP;
							}

							next_step = STEP_EAE_COM_LOAD_MQ;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_MUL_MQ_LOOP_LOAD -> NEXT
						case STEP_EAE_MUL_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in SC
							latch_step = 1;

							next_step = STEP_EAE_MUL_MQ_LOOP_LOAD;
							break;

						// Load MQ into OB so we can check the first bit
						// MQ -> OB
						// STEP_EAE_MUL_READ_PC -> NEXT
						case STEP_EAE_MUL_MQ_LOOP_LOAD:

							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;

							next_step = STEP_EAE_MUL_READ_PC;
							break;
							
						// Read CORE[PC] into MB
						// CORE[PC] -> MB
						// STEP_SRV_MUL_MQ_CHECK -> NEXT
						case STEP_EAE_MUL_READ_PC:

							// Prepare to read from core
							bus_output_select = BUS_SELECT_CORE;
							select_pc_ma = ADDR_SELECT_PC;

							// Place it in MB
							latch_mb = 1;

							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_MUL_MQ_CHECK;
							break;
							
						// Increment the SC counter
						// We don't need a dedicated cycle for this, but we weren't doing anything else here
						// SC + 1 -> SC
						// STEP_EAE_MUL_COMP_FLAG -> NEXT
						case STEP_EAE_MUL_SC_INC:
						
							// Increment SC register
							constant_value = 1;
							latch_step = 1;
						
							next_step = STEP_EAE_MUL_COMP_FLAG;
							break;

						// Either complement the flag or branch directly to shifting
						// AC -> OB
						// IF FLAG_LINK:
						//  0 -> FLAG_LINK
						//  STEP_EAE_MUL_ADD -> NEXT
						// ELSE:
						//  STEP_EAE_MUL_AC_SHIFT -> NEXT
						case STEP_EAE_MUL_COMP_FLAG:
						
							// Put AC back into OB again
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;

							if (flag_link) {

								// Invert the link register
								alu_link_select = ALU_LINK_COMP;
								
								next_step = STEP_EAE_MUL_ADD;
							} else {
								next_step = STEP_EAE_MUL_AC_SHIFT;
							}
							break;
							
						// Perform the addition of MB into AC
						// (OB + MB) -> AC, FLAG_LINK
						// STEP_EAE_MUL_AC_SHIFT -> NEXT
						case STEP_EAE_MUL_ADD:
						
							// Put the ALU on bus
							bus_output_select = BUS_SELECT_ALU;
							
							// Prepare to add
							alu_op_select = ALU_ADD;
							alu_link_select = ALU_LINK_ARITH;
							
							// Put it in OB and AC
							latch_ob = 1;
							latch_ac = 1;
						
							next_step = STEP_EAE_MUL_AC_SHIFT;
							break;
							

						// Shift AC right and store link
						// AC >> 1 -> AC, FLAG_LINK
						// STEP_EAE_MUL_SC_LOAD -> NEXT
						case STEP_EAE_MUL_AC_SHIFT:
						
							// Put the ALU on bus
							bus_output_select = BUS_SELECT_ALU;
							
							// Prepare to shift
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAR;
							alu_link_select = ALU_LINK_SHIFT;
							
							// Put it in OB and AC
							latch_ob = 1;
							latch_ac = 1;
							
							next_step = STEP_EAE_MUL_MQ_LOAD;
							break;

						// Put MQ into OB prior to shifting
						// MQ -> OB
						// STEP_EAE_MUL_MQ_SHIFT -> NEXT
						case STEP_EAE_MUL_MQ_LOAD:
						
							// MQ -> OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							next_step = STEP_EAE_MUL_MQ_SHIFT;
							break;
							
						// Shift MQ right and store link
						// OB >> 1 -> MQ, OB
						// 0 -> FLAG_LINK
						// STEP_SRV_MUL_MQ_CHECK -> NEXT
						case STEP_EAE_MUL_MQ_SHIFT:
						
							// Prepare to shift
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAR;
							alu_link_select = ALU_LINK_SHIFT;
							
							// Place it in OB and MQ 
							latch_ob = 1;
							latch_mq = 1;
						
							next_step = STEP_SRV_MUL_MQ_CHECK;
							next_decode_mode = DECODE_MODE_SERVICE;
							break;
							
							
						// Multiply positive AC sign handling
						// MQ -> MB
						// IF !FLAG_LINK_INIT:
						//  STEP_EAE_PC_NEXT -> NEXT
						// ELSE:
						//  STEP_EAE_MUL_COMP_MQ -> NEXT
						case STEP_EAE_MUL_PACS:
							
							// MQ -> MB
							bus_output_select = BUS_SELECT_MQ;
							latch_mb = 1;
							
							if (!flag_link_init) {
								next_step = STEP_EAE_PC_NEXT;
							} else {
								next_step = STEP_EAE_MUL_COMP_MQ;
							}
							break;
							
						// Multiply negative AC sign handling
						// MQ -> MB
						// IF FLAG_LINK_INIT:
						//  STEP_EAE_PC_NEXT -> NEXT
						// ELSE:
						//  STEP_EAE_MUL_COMP_MQ -> NEXT
						case STEP_EAE_MUL_PACS:
							
							// MQ -> MB
							bus_output_select = BUS_SELECT_MQ;
							latch_mb = 1;
							
							if (flag_link_init) {
								next_step = STEP_EAE_PC_NEXT;
							} else {
								next_step = STEP_EAE_MUL_COMP_MQ;
							}
							break;
							
						// Complement MQ
						// (OB XOR MB) -> MQ
						// STEP_EAE_MUL_AC_LOAD -> NEXT
						case STEP_EAE_MUL_COMP_MQ:
						
							// Do complement
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							
							// Put it in MQ
							latch_mq = 1;
						
							next_step = STEP_EAE_MUL_AC_LOAD;
							break;
							
						// Load AC into MB
						// AC -> MB
						// STEP_EAE_MUL_COMP_AC -> NEXT
						case STEP_EAE_MUL_AC_LOAD:
						
							// AC -> MB
							bus_output_select = BUS_SELECT_AC;
							latch_mb = 1;
						
							next_step = STEP_EAE_MUL_COMP_AC;
							break;
							
						// Complement AC
						// (OB XOR MB) -> AC
						// STEP_EAE_PC_NEXT -> NEXT
						case STEP_EAE_MUL_COMP_AC:
						
							// Do complement
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							
							// Put it in AC
							latch_ac = 1;
						
							next_step = STEP_EAE_PC_NEXT;
							break;


						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE multiply step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
					}
					break;
				
				case EAE_OPCODE_DIV:
				
				
					// EAE multiply steps
					switch (step) {

						// Reset FLAG_LINK
						// Also put 0777777 into OB
						// 0 -> FLAG_LINK
						// STEP_EAE_COM_LOAD_MQ -> NEXT
						case STEP_EAE_EXECUTE_BEGIN:

							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;

							// Reset flag
							if (!flag_link) {
								alu_link_select = ALU_LINK_KEEP;
							} else {
								alu_link_select = ALU_LINK_COMP;
							}

							next_step = STEP_EAE_COM_LOAD_MQ;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_DIV_READ_PC -> NEXT
						case STEP_EAE_DIV_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in back into MA (We don't want it in SC just yet)
							latch_ma = 1;

							next_step = STEP_EAE_DIV_READ_PC;
							break;
							
						// Read CORE[PC] into MB
						// CORE[PC] -> MB
						// STEP_EAE_DIV_AC_LOAD -> NEXT
						case STEP_EAE_DIV_READ_PC:

							// Prepare to read from core
							bus_output_select = BUS_SELECT_CORE;
							select_pc_ma = ADDR_SELECT_PC;

							// Place it in MB
							latch_mb = 1;

							next_step = STEP_EAE_DIV_AC_LOAD;
							break;
							
						// Load AC into OB
						// AC -> OB
						// STEP_EAE_DIV_OVFL -> NEXT
						case STEP_EAE_DIV_AC_LOAD:
						
							// Load AC into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_OVFL;
							break;
							
						// Check for overflow 
						// (OB - MB) -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_PC_NEXT -> NEXT
						case STEP_EAE_DIV_OVFL:
						
							// Perform subtraction
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_AMB;
							alu_link_select = ALU_LINK_ARITH;
							
							// Load into OB and AC
							latch_ob = 1;
							latch_ac = 1;
							
							next_step = STEP_EAE_DIV_PC_NEXT;
							break;
							
						// PC + 1 -> PC
						// STEP_EAE_DIV_PREPARE -> NEXT
						case STEP_EAE_DIV_PC_NEXT:
						
							// Increment the PC
							bus_output_select = BUS_SELECT_CROSS;
							select_pc_ma = ADDR_SELECT_PC;
							latch_pc = 1;
							constant_value = 1;
							
							next_step = STEP_EAE_DIV_PREPARE;
							break;
							
						// Check the flag
						// If flag is set, go to fetch
						// Otherwise load MA into SC and prepare to loop
						// IF !FLAG_LINK:
						//  !FLAG_LINK -> FLAG_LINK
						//  STEP_SRV_FETCH -> NEXT
						// ELSE:
						//  MA -> SC
						//  STEP_EAE_DIV_SC_INC -> NEXT
						case STEP_EAE_DIV_PREPARE:
						
							if (!flag_link) {
								
								// Invert link flag
								bus_output_select = BUS_SELECT_AC;
								latch_ob = 1;
								alu_link_select = ALU_LINK_COMP;
								
								next_step = STEP_SRV_FETCH;
								next_decode_mode = DECODE_MODE_SERVICE;
							} else {
								// Load MA into SC
								bus_output_select = BUS_SELECT_CROSS;
								select_pc_ma = ADDR_SELECT_MA;
								latch_step = 1;
								
								next_step = STEP_EAE_DIV_SC_INC;
							}
							break;
						
						// Increment SC
						// SC + 1 -> SC
						// STEP_EAE_DIV_MQ_LOAD -> NEXT
						case STEP_EAE_DIV_SC_INC:
						
							// Increment SC
							latch_step = 1;
							constant_value = 1;
							
							next_step = STEP_EAE_DIV_MQ_LOAD;
							break;
							
						// Load MQ into OB
						// Also complement link
						// MQ -> OB
						// !FLAG_LINK -> FLAG_LINK
						// IF FLAG_LINK:
						//  STEP_SRV_DIV_MQ_SHIFT_Q -> NEXT
						// ELSE:
						//  STEP_SRV_DIV_MQ_SHIFT -> NEXT
						case STEP_EAE_DIV_MQ_LOAD:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							// Complement link
							alu_link_select = ALU_LINK_COMP;
							
							next_decode_mode = DECODE_MODE_SERVICE;
							if (flag_link) {
								next_step = STEP_SRV_DIV_MQ_SHIFT_Q;
							} else {
								next_step = STEP_SRV_DIV_MQ_SHIFT;
							}
							break;
							
						// Shift AC left once, quotent bit is not set
						// OB << 1 -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_SUB -> NEXT
						case STEP_EAE_DIV_AC_SHIFT:
						
							// Perform left shift
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAL;
							alu_link_select = ALU_LINK_SHIFT;
							
							// Put it in AC and OB
							latch_ac = 1;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_SUB;
							break;
							
						// Shift AC left once, quotent bit is set
						// OB << 1 -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_ADD -> NEXT
						case STEP_EAE_DIV_AC_SHIFT_Q:
						
							// Perform left shift
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAL;
							alu_link_select = ALU_LINK_SHIFT;
							
							// Put it in AC and OB
							latch_ac = 1;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_ADD;
							break;
							
						// Add AC and the last bit of memory read
						// OB + MB -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_SC_INC -> NEXT
						case STEP_EAE_DIV_ADD:
							
							// Prepare addition
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_ADD;
							alu_link_select = ALU_LINK_ARITH;
							
							// Put it in OB and AC
							latch_ac = 1;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_SC_INC;
							break;
							
						// Subtract AC and the last bit of memory read
						// OB + MB -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_SC_INC -> NEXT
						case STEP_EAE_DIV_SUB:
							
							// Prepare addition
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_AMB;
							alu_link_select = ALU_LINK_ARITH;
							
							// Put it in OB and AC
							latch_ac = 1;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_SC_INC;
							break;
							
						// Add AC and the last bit of memory read
						// We do not loop this time
						// OB + MB -> AC, OB, FLAG_LINK
						// STEP_EAE_DIV_CHACS -> NEXT
						case STEP_EAE_DIV_ADD_FIN:
							
							// Prepare addition
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_ADD;
							alu_link_select = ALU_LINK_ARITH;
							
							// Put it in OB and AC
							latch_ac = 1;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_CHACS;
							break;
							
						// Division negative EAE AC sign handling
						// Complement AC unconditionally
						// If link init, go fetch the next instruction
						// Otherwise do MQ complement next
						// OB XOR MB -> AC
						// IF FLAG_LINK_INIT:
						//  STEP_SRV_FETCH -> NEXT
						// ELSE:
						//  STEP_EAE_DIV_MQ_LOAD_TWO -> NEXT
						case STEP_EAE_DIV_NACS:
						
							// Perform XOR
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							
							// Put it in AC
							latch_ac = 1;
							
							if (flag_link_init) {
								next_decode_mode = DECODE_MODE_SERVICE;
								next_step = STEP_SRV_FETCH;
							} else {
								next_step = STEP_EAE_DIV_MQ_LOAD_TWO;
							}
						
							break;
							
						// Division positive AC sign handling
						// If link init, do MQ complement
						// Otherwise go fetch the next instruction
						// IF FLAG_LINK_INIT:
						//  GOTO STEP_EAE_DIV_MQ_LOAD_TWO
						// ELSE:
						//  STEP_SRV_FETCH -> NEXT
						case STEP_EAE_DIV_PACS:
							
							if (!flag_link_init) {
								next_decode_mode = DECODE_MODE_SERVICE;
								next_step = STEP_SRV_FETCH;
								break;
							}
							
							// Fall through to STEP_EAE_DIV_MQ_LOAD_TWO
							
						// Prepare to complement MQ
						// MQ -> OB
						// STEP_EAE_DIV_MQ_COMP -> NEXT
						case STEP_EAE_DIV_MQ_LOAD_TWO:
						
							// Put MQ in OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							next_step = STEP_EAE_DIV_MQ_COMP;
							break;
							
						// Complement MQ
						// OB XOR MB -> MQ
						// STEP_SRV_FETCH -> NEXT
						case STEP_EAE_DIV_MQ_COMP:
						
							// Perform XOR
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							
							// Put it in AC
							latch_mq = 1;
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
							
							
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE divide step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
							
					}
					break;

				case EAE_OPCODE_NORM:
				
					// EAE normalize steps
					switch (step) {


						// Setup to load SC
						// 0777777 -> OB
						case STEP_EAE_EXECUTE_BEGIN:
						
							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;
						
							next_step = STEP_EAE_COM_LOAD_SC;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_NORM_AC_INIT -> NEXT
						case STEP_EAE_NORM_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in SC
							latch_step = 1;

							next_step = STEP_EAE_NORM_AC_INIT;
							break;

						// Load AC into OB
						// AC -> OB
						// STEP_EAE_NORM_GETBIT_A -> NEXT
						case STEP_EAE_NORM_AC_INIT:
						
							// Put AC into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
						
							next_step = STEP_EAE_NORM_GETBIT_A;
							break;
							
						// Shift OB[17] into link register
						// OB[17] -> FLAG_LINK
						// STEP_EAE_NORM_GETBIT_B -> NEXT
						case STEP_EAE_NORM_GETBIT_A:
						
							// Perform a singl left shift
							bus_output_select = BUS_SELECT_AC;
							alu_op_select = ALU_SHIFT_RAL;
							alu_link_select = ALU_LINK_SHIFT;
							latch_ob = 1;
						
							next_step = STEP_EAE_NORM_GETBIT_B;
							break;
							
						// Shift OB[16] into link register
						// OB[16] -> FLAG_LINK
						// STEP_EAE_NORM_CHECK_A -> NEXT
						case STEP_EAE_NORM_GETBIT_B:
						
							// Perform a singl left shift
							bus_output_select = BUS_SELECT_AC;
							alu_op_select = ALU_SHIFT_RTL;
							alu_link_select = ALU_LINK_SHIFT;
							latch_ob = 1;
						
							next_step = STEP_EAE_NORM_CHECK_A;
							break;
							
						// Check contents of OB[17]
						// Carry this information into the next step
						// IF FLAG_LINK:
						//  STEP_EAE_NORM_CHECK_BY -> NEXT
						// ELSE:
						//  STEP_EAE_NORM_CHECK_BX -> NEXT
						case STEP_EAE_NORM_CHECK_A:
						
							if (flag_link) {
								next_step = STEP_EAE_NORM_CHECK_BY;
							} else {
								next_step = STEP_EAE_NORM_CHECK_BX;
							}
							break;
							
						// Check contenrs of OB[16]
						// OB[17] is 0
						// Make sure we reset the flag register to FLAG_LINK_INIT
						// We will also do the MQ load and increment SC
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						// IF FLAG_LINK:
						//  STEP_SRV_FETCH -> NEXT
						// ELSE:
						//  SC + 1 -> SC
						//  STEP_EAE_NORM_MQ_SHIFT -> NEXT
						case STEP_EAE_NORM_CHECK_BX:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
							
							// Check the link, if it's different from OB[17] we are done
							if (flag_link) {
								next_decode_mode = DECODE_MODE_SERVICE;
								next_step = STEP_SRV_FETCH;
							} else {
								
								// Increment SC
								constant_value = 1;
								latch_step = 1;
								
								next_step = STEP_EAE_NORM_MQ_SHIFT;
							}
							break;
							
						// Check contenrs of OB[16]
						// OB[17] is 1
						// Make sure we reset the flag register to FLAG_LINK_INIT
						// We will also do the MQ load and increment SC
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						// IF !FLAG_LINK:
						//  STEP_SRV_FETCH -> NEXT
						// ELSE:
						//  SC + 1 -> SC
						//  STEP_EAE_NORM_MQ_SHIFT -> NEXT
						case STEP_EAE_NORM_CHECK_BY:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
							
							// Check the link, if it's different from OB[17] we are done
							if (!flag_link) {
								next_decode_mode = DECODE_MODE_SERVICE;
								next_step = STEP_SRV_FETCH;
							} else {
								
								// Increment SC
								constant_value = 1;
								latch_step = 1;
								
								next_step = STEP_EAE_NORM_MQ_SHIFT;
							}
							break;
							
						// Perform left shift on MQ
						// OB << 1 -> MQ, OB, FLAG_LINK
						// STEP_EAE_NORM_AC_LOAD -> NEXT
						case STEP_EAE_NORM_MQ_SHIFT:
		
							// Do left shift
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAL;
							alu_link_select = ALU_LINK_SHIFT;
							
							// Put it in MQ and OB
							latch_mq = 1;
							latch_ob = 1;
		
							next_step = STEP_EAE_NORM_AC_LOAD;
							break;
							
						// Load AC into OB
						// AC -> OB
						// STEP_SRV_NORM_AC_SHIFT -> NEXT
						case STEP_EAE_NORM_AC_LOAD:
						
							// Put AC into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_NORM_AC_SHIFT;
							break;
							
						// Restore link flag prior to SC exit
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						case STEP_EAE_NORM_LINK_REST:
						
							// Put AC into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
						
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
						
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE normalize step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
							
					}
					break;
				
				case EAE_OPCODE_LRS:
				
					// EAE long right shift steps
					switch (step) {


						// Setup to load SC
						// 0777777 -> OB
						case STEP_EAE_EXECUTE_BEGIN:
						
							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;
						
							next_step = STEP_EAE_COM_LOAD_SC;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_LRS_LINK_REST -> NEXT
						case STEP_EAE_LRS_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in SC
							latch_step = 1;

							next_step = STEP_EAE_LRS_LINK_REST;
							break;
							
						// Set the link flag to link init flag
						// Also put AC into OB
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						case STEP_EAE_LRS_LINK_REST:
						
							// Put AC into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
						
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_LRS_AC_SHIFT;
							break;
							
						// Load MQ into OB
						// Also increment SC
						// MQ -> OB
						// SC + 1 -> SC
						// STEP_EAE_LRS_MQ_SHIFT -> NEXT
						case STEP_EAE_LRS_MQ_LOAD:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
							
							// Increment SC
							constant_value = 1;
							latch_step = 1;
						
							next_step = STEP_EAE_LRS_MQ_SHIFT;
							break;
							
						// Shift MQ right once
						// OB >> 1 -> OB, MQ
						// STEP_EAE_LRS_LINK_REST -> NEXT
						case STEP_EAE_LRS_MQ_SHIFT:
						
							// Shift right once
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAR;
							
							// Load into OB and MQ
							latch_ob = 1;
							latch_mq = 1;
						
							next_step = STEP_EAE_LRS_LINK_REST;
							break;
							
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE LRS step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
					}
					break;
				
				case EAE_OPCODE_LLS:
				
					// EAE long left shift steps
					switch (step) {


						// Setup to load SC
						// 0777777 -> OB
						case STEP_EAE_EXECUTE_BEGIN:
						
							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;
						
							next_step = STEP_EAE_COM_LOAD_SC;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_LLS_LINK_REST -> NEXT
						case STEP_EAE_LLS_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in SC
							latch_step = 1;

							next_step = STEP_EAE_LLS_LINK_REST;
							break;
							
						// Set the link flag to link init flag
						// Also put AC into OB
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						// STEP_SRV_LLS_MQ_SHIFT -> NEXT
						case STEP_EAE_LLS_LINK_REST:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_MQ;
							latch_ob = 1;
						
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_LLS_MQ_SHIFT;
							break;
							
						// Load AC into OB
						// Also increment SC
						// AC -> OB
						// SC + 1 -> SC
						// STEP_EAE_LLS_AC_SHIFT -> NEXT
						case STEP_EAE_LLS_AC_LOAD:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
							
							// Increment SC
							constant_value = 1;
							latch_step = 1;
						
							next_step = STEP_EAE_LLS_AC_SHIFT;
							break;
							
						// Shift AC left once
						// OB << 1 -> OB, AC
						// STEP_EAE_LLS_LINK_REST -> NEXT
						case STEP_EAE_LLS_AC_SHIFT:
						
							// Shift left once
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAL;
							
							// Load into OB and AC
							latch_ob = 1;
							latch_ac = 1;
						
							next_step = STEP_EAE_LLS_LINK_REST;
							break;
							
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE LLS step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
					}
					break;
				
				case EAE_OPCODE_AC_LEFT:
				
					// EAE long left shift steps
					switch (step) {


						// Setup to load SC
						// 0777777 -> OB
						case STEP_EAE_EXECUTE_BEGIN:
						
							// Load OB
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_PRESET;
							latch_ob = 1;
						
							next_step = STEP_EAE_COM_LOAD_SC;
							break;
							
						// Negate SC
						// (OB XOR MB) + 1 -> SC
						// STEP_EAE_ALS_LINK_REST -> NEXT
						case STEP_EAE_ALS_NEG_SC:

							// Perform negate (XOR + 1)
							bus_output_select = BUS_SELECT_ALU;
							alu_op_select = ALU_XOR;
							alu_select_ones = 1;

							// Place in SC
							latch_step = 1;

							next_step = STEP_EAE_ALS_LINK_REST;
							break;
							
						// Set the link flag to link init flag
						// Also put AC into OB
						// AC -> OB
						// FLAG_LINK_INIT -> FLAG_LINK
						// STEP_SRV_ALS_SC_CHECK -> NEXT
						case STEP_EAE_ALS_LINK_REST:
						
							// Put MQ into OB
							bus_output_select = BUS_SELECT_AC;
							latch_ob = 1;
						
							// Set the link flag to link flag init
							if (flag_link != flag_link_init) {
								alu_link_select = ALU_LINK_COMP;
							}
						
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_ALS_SC_CHECK;
							break;
							
						// Shift AC left once
						// OB << 1 -> AC, OB
						// STEP_SRV_ALS_SC_CHECK -> NEXT
						case STEP_EAE_ALS_AC_SHIFT:
						
							// Shift left once
							bus_output_select = BUS_SELECT_ALU;
							alu_select_shifter = 1;
							alu_op_select = ALU_SHIFT_RAL;
							
							// Load into OB and AC
							latch_ob = 1;
							latch_ac = 1;
							
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_ALS_SC_CHECK;
							break;

							
						default:
							// Invalid step, stop instruction execution
							console.log("Warning: We tried to decode an unimplemented EAE ALS step!");
							next_decode_mode = DECODE_MODE_SERVICE;
							next_step = STEP_SRV_FETCH;
							break;
					}
					break;
				
				default:
					// Invalid EAE opcode, stop instruction execution
					console.log("Warning: We tried to decode an unimplemented EAE instruction: " + eae_opcode);
					next_decode_mode = DECODE_MODE_SERVICE;
					next_step = STEP_SRV_FETCH;
					break;
					
					
			}
			
			
		} else {
			// Secondary EAE setup mode
			let clear_ac = getbit(input, 7, 1);
			let or_mq_ac = getbit(input, 8, 1);
			let load_eae_sign = getbit(input, 9, 1);
			let flag_eae_ac_sign = getbit(input, 10, 1);
			
			if (doTrace && enableUcTrace) {
				console.log("Decode EAE Setup: " + step);
			}
			
			switch (step) {
				
				// If IR['6] and FLAG_LINK, set EAE AC sign to link flag
				// Otherwise set it to zero
				// IF LOAD_EAE_SIGN:
				//  1 && AC['0] -> FLAG_EAE_AC_SIGN
				// ELSE:
				//  0 && AC['0] -> FLAG_EAE_AC_SIGN
				// AC -> MB
				// STEP_EAE_SET_LINK_INIT -> NEXT
				case STEP_EAE_SET_AC_SIGN:
				
					// Set bus to AC
					// This will allow us to conditionally set EAE_AC_SIGN
					bus_output_select = BUS_SELECT_AC;
					
					// Latch MB
					// This is also used to write to EAE_AC_SIGN
					latch_mb = 1;
					constant_value = 1;
					
					// Check condition
					if (load_eae_sign) {
						// 1 && OB['0] -> FLAG_EAE_AC_SIGN
						if (flag_link) {
							alu_link_select = ALU_LINK_KEEP;
						} else {
							alu_link_select = ALU_LINK_COMP;
						}
					} else {
						// 0 -> FLAG_EAE_AC_SIGN
						if (!flag_link) {
							alu_link_select = ALU_LINK_KEEP;
						} else {
							alu_link_select = ALU_LINK_COMP;
						}
					}

					
					next_step = STEP_EAE_SET_LINK_INIT;
					break;
					
				// Set flag init to FLAG_LINK
				// FLAG_LINK -> FLAG_LINK_INIT
				// 0777777 -> MB
				// STEP_EAE_OR_MQ_AC -> NEXT
				case STEP_EAE_SET_LINK_INIT:
				
					// Set bus to 0777777
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_PRESET;
					
					// Latch MB
					// This is also used to write to EAE_AC_SIGN
					latch_mb = 1;
					constant_value = 1;
					
					// FLAG_LINK -> FLAG_LINK_INIT
					alu_link_select = ALU_LINK_KEEP;
				
					next_step = STEP_EAE_OR_MQ_AC;
					break;
					
				// If IR['7], then begin path to OR MQ with AC
				// Otherwise, if IR['6] and FLAG_LINK is set then begin path to complement AC
				// If both are false, continue on to clear AC
				// AC -> OB
				// IF OR_MQ_AC:
				//  STEP_EAE_OR_MQ_AC_LOAD -> NEXT
				// ELSE:
				//  STEP_EAE_COMP_AC -> NEXT
				case STEP_EAE_OR_MQ_AC:
				
					// Move AC into OB
					bus_output_select = BUS_SELECT_AC;
					latch_ob = 1;
					
					if (or_mq_ac) {
						// Go and start performing an OR between MQ and AC
						next_step = STEP_EAE_OR_MQ_AC_LOAD;
					} else {
						// Go and conditionally complement AC
						next_step = STEP_EAE_COMP_AC;
					}
					break;
					
				// Load MQ into MB
				// MQ -> MB
				// STEP_EAE_OR_MQ_AC_LATCH -> NEXT
				case STEP_EAE_OR_MQ_AC_LOAD:
				
					// Move MQ into MB
					bus_output_select = BUS_SELECT_MQ;
					latch_mb = 1;
				
					next_step = STEP_EAE_OR_MQ_AC_LATCH;
					break;
					
				// Load MQ OR AC into MQ
				// (OB OR MB) -> MQ
				// IF CLEAR_AC:
				//  STEP_EAE_CLEAR_AC -> NEXT
				// ELSE:
				//  STEP_EAE_EXECUTE_BEGIN -> NEXT
				case STEP_EAE_OR_MQ_AC_LATCH:
				
					// Perform (OB OR MB) -> MQ
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_OR;
					latch_mq = 1;
				
					if (clear_ac) {
						next_step = STEP_EAE_CLEAR_AC 
					} else {
						next_step = STEP_EAE_EXECUTE_BEGIN;
					}
					break;
					
				// Load AC XOR 0777777 into AC
				// IF FLAG_EAE_AC_SIGN:
				//  (OB XOR MB) -> AC
				//  IF CLEAR_AC:
				//   STEP_EAE_CLEAR_AC -> NEXT
				//  ELSE:
				//   STEP_EAE_EXECUTE_BEGIN -> NEXT
				// ELSE IF !CLEAR_AC:
				//  STEP_EAE_EXECUTE_BEGIN -> NEXT
				// ELSE:
				//  GOTO STEP_EAE_CLEAR_AC
				case STEP_EAE_COMP_AC:
				
					if (flag_eae_ac_sign) {
						// Perform (OB XOR MB) -> AC
						bus_output_select = BUS_SELECT_ALU;
						alu_op_select = ALU_XOR;
						latch_ac = 1;

						if (clear_ac) {
							next_step = STEP_EAE_CLEAR_AC
						} else {
							next_step = STEP_EAE_EXECUTE_BEGIN;
						}
						break;
					} else if (!clear_ac) {
						next_step = STEP_EAE_EXECUTE_BEGIN;
						break;
					}

					// Fall through to clear AC

					
				// Load 0 into AC
				// 0 -> AC
				// STEP_EAE_EXECUTE_BEGIN -> NEXT
				case STEP_EAE_CLEAR_AC:
				
					// 0 -> QC
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_CLEAR;
					latch_ac = 1;
					
					next_step = STEP_EAE_EXECUTE_BEGIN;
					break;
					
				// Common mutliply divide setup
				// Prepare to complement MQ if FLAG_EAE_AC_SIGN
				// IF FLAG_EAE_AC_SIGN:
				//  MQ -> MB
				//  STEP_EAE_COM_COMP_MQ -> NEXT
				// ELSE:
				//  GOTO STEP_EAE_COM_LOAD_SC
				case STEP_EAE_COM_LOAD_MQ:

					if (flag_eae_ac_sign) {
						// Set bus to MQ
						bus_output_select = BUS_SELECT_MQ;

						// Latch MB
						latch_mb = 1;

						next_step = STEP_EAE_COM_COMP_MQ;
						break;
					}

					// Fall through to STEP_EAE_COM_LOAD_SC

				// Common arithmetic setup
				// Prepare to negate SC
				// MA -> MB
				// STEP_EAE_COMMON_COMPLETE -> NEXT
				case STEP_EAE_COM_LOAD_SC:

					// Put MA on the bus
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_MA;

					// Place it in MB
					latch_mb = 1;

					next_step = STEP_EAE_COMMON_COMPLETE;
					break;

				
				// Complement MQ
				// (OB XOR MB) -> MQ
				// STEP_EAE_COM_LOAD_SC -> NEXT
				case STEP_EAE_COM_COMP_MQ:

					// Perform XOR operation
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_XOR;

					// Place it in MQ
					latch_mq = 1;

					next_step = STEP_EAE_COM_LOAD_SC;
					break;
					
				// Put 0777777 into OB and check EAE AC sign for multiply
				// 0777777 -> OB
				// IF FLAG_EAE_AC_SIGN:
				//  STEP_EAE_MUL_NACS -> NEXT
				// ELSE:
				//  STEP_EAE_MUL_PACS -> NEXT
				case STEP_EAE_MUL_CHACS:
				
					// Put 0777777 into OB
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_PRESET;
					latch_ob = 1;
					
					if (flag_eae_ac_sign) {
						next_step = STEP_EAE_MUL_NACS;
					} else {
						next_step = STEP_EAE_MUL_PACS;
					}
					break;
					
				// Put 0777777 into MB and check EAE AC sign for division
				// 0777777 -> MB
				// IF FLAG_EAE_AC_SIGN:
				//  STEP_EAE_DIV_NACS -> NEXT
				// ELSE:
				//  STEP_EAE_DIV_PACS -> NEXT
				case STEP_EAE_DIV_CHACS:
				
					// Put 0777777 into MB
					bus_output_select = BUS_SELECT_ALU;
					alu_op_select = ALU_PRESET;
					latch_mb = 1;
					
					if (flag_eae_ac_sign) {
						next_step = STEP_EAE_DIV_NACS;
					} else {
						next_step = STEP_EAE_DIV_PACS;
					}
					break;
					
				// PC + 1 -> PC
				// STEP_SRV_FETCH -> NEXT
				case STEP_EAE_PC_NEXT:
				
					// Increment the PC
					bus_output_select = BUS_SELECT_CROSS;
					select_pc_ma = ADDR_SELECT_PC;
					latch_pc = 1;
					constant_value = 1;
					
					next_step = STEP_SRV_FETCH;
					next_decode_mode = DECODE_MODE_SERVICE;
					break;

				default:
					// Invalid EAE opcode, stop instruction execution
					console.log("Warning: We tried to decode an unimplemented EAE service step!");
					next_decode_mode = DECODE_MODE_SERVICE;
					next_step = STEP_SRV_FETCH;
					break;
			}
			
		}
		
		// Build the next state
		next_state = next_step & 077;
	}
	
	// Return new control register
	let latch_control = (latch_ir << BUS_LATCH_IR) | 
						(latch_ma << BUS_LATCH_MA) | 
						(latch_pc << BUS_LATCH_PC) | 
						(latch_ac << BUS_LATCH_AC) | 
						(latch_step << BUS_LATCH_STEP) | 
						(latch_mq << BUS_LATCH_MQ) | 
						(latch_mb << BUS_LATCH_MB) | 
						(write_core << BUS_LATCH_CORE);
	
	let bus_control = 	bus_output_select | 
						(select_pc_ma << 3) | 
						(halt_indicator << 4) | 
						(address_register_mode << 5) | 
						(constant_value << 7);
	
	let dev_control =	(latch_wrtbk << BUS_LATCH_WRTBK) |
						(extra_signal << EXTRA_SIGNAL) |
						(iot_pulse << IOT_PULSE) |
						(dev_req_grant << DEV_REQ_GRANT) |
						(req_addr_phase << REQ_ADDR_PHASE) |
						(jmp_i_detect << JMP_I_DETECT) |
						(interrupt_detect << INTERRUPT_DETECT) |
						(read_in_pulse << READ_IN_PULSE);
						
	let alu_control = 	(alu_op_select << ALU_OP_SELECT) | 
						(alu_link_select << ALU_LINK_SELECT) | 
						(alu_select_shifter << ALU_SELECT_SHIFTER) | 
						(alu_select_ones << ALU_SELECT_ONES) | 
						(latch_ob << ALU_LATCH_OB);
	
	return [
			(next_state | (next_decode_mode << 6)) & 0377, 	// ROM 0 (State management)
			latch_control & 0377, 							// ROM 1 (Primary latches)
			bus_control & 0377, 							// ROM 2 (Bus control)
			dev_control & 0377,								// ROM 3 (Device control)
			alu_control & 0377,								// ROM 4 (ALU control)
			ir_fetch_indicate,								// IR fetch indicate
	];
}

/*
 * Basically just sets the value of a signal and makes sure it isn't already set
 */
function assert(input, val) {
	if (input == -1) {
		return val;
	} else {
		console.log("WARNING: Multiple assert on bus!");
		var err = new Error();
		console.log(err.stack);
		return input;
	}
}

/*
 * Checks to make sure that a bus has a valid signal on it
 * Defaults to 0 and throws and error if not
 */ 
function bus(input) {
	if (input < 0) {
		console.log("WARNING: Nothing on bus!");
		console.log("Got: " + input);
		var err = new Error();
		console.log(err.stack);
		return 0;
	}
	return input;
}

/*
 * Gets bits from a an input
 */
function getbit(input, bit, count) {
	return (input >> bit) & ((2**(count))-1);
}

// Initalize CPU
clear_all_flags(device_states);
propagate(cpu_state, device_states);
