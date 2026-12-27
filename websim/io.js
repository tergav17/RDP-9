/*
 * io.js
 *
 * assorted input / output routines
 */
 
// I/O elements 
const dump_core = document.getElementById("button-dump-core");
const mount_ppt = document.getElementById("button-mount-ppt");
const mount_rb = document.getElementById("button-mount-rb");
const rewind_ppt = document.getElementById("button-rewind-ppt");
const upload_core = document.getElementById("upload-core");
const terminal = document.getElementById("terminal");
const readout = document.getElementById("readout");

const upload_ppt = document.getElementById("upload-ppt");
const upload_img = document.getElementById("upload-img");

const play_bell = document.getElementById("play-bell");

/* --- IO SUBSYSTEM EMULATION --- */

const API_DEVICE_ID = 033;
const MEM_DEVICE_ID = 077;

// System flag states
var sysflag_state = {
	
	// Memory management enable
	r_flag_memm: 0,
	
	// Interrupt enable
	r_flag_pi: 0,
	
	// Restore pending
	r_flag_rest_pending: 0,
	
	// EMIR pending
	r_flag_emir_pending: 0
};

// Device request 
var drq_state = {
	
	// Selected device
	r_selected_dev: 0,
	
	// Device request status
	r_drq: 0,
	
	// Selected operation
	r_req_dma: 0,
	r_req_dev_chan: 0,
	
	// Device endpoints
	devices: []
	
};

// Populate available DRQs
for (let i = 0; i < 8; i++) {
	
	// Set default values
	drq_state.devices[i] = {};
	drq_state.devices[i].s_drq_grant = 0;
	drq_state.devices[i].r_drq = 0;
	drq_state.devices[i].r_req_dma = 0;
	drq_state.devices[i].r_req_dev_chan = 0;
	
};

const RTC_DEVICE_ID = 0;
const RTC_DRQ_PRIORITY = 0;
const RTC_TICK_TIME = 50000;

// Real time clock
var rtc_state = {
	
	// RTC timer
	rtc_timer: 0,
	
	// Real time clock enable
	r_rtc_enable: 0,
	
	// Real time clock flag
	r_rtc_flag: 0
	
};

const PPTR_DEVICE_ID = 1;
const PPTR_MODE_ALPHA = 0;
const PPTR_MODE_BINARY = 1;
const PPTR_MODE_NULL = 2;
const PPTR_DELAY_CONST = 1000;

// Paper tape reader / punch state
var ppt_state = {
	
	// Paper tape data
	pptr_data: [],
	
	// Paper tape buffer
	r_pptr_buffer: 0,
	
	// Paper tape has data
	r_pptr_flag: 1,
	
	// Paper tape reader mode
	pptr_mode: PPTR_MODE_NULL,
	
	// Paper tape reader counter
	pptr_counter: 0,
	
	// Paper tape stop
	pptr_stop: 0,
	
	// Paper tape reader delay
	pptr_delay: 0,
	
	// Paper tape pointer
	pptr_pointer: 0
	
};

const TTY_KEYBD_DEVICE_ID = 3;
const TTY_PRINT_DEVICE_ID = 4;

// TTY printer / keyboard state
var tty_state = {
	
	// Printer ready flag
	r_printer_flag: 1,
	
	// Printer delay constant
	printer_delay: 0,
	
	// Keyboard ready flag
	r_keyboard_flag: 1,
	
	// Keyboard buffer
	r_keyboard_buffer: 0
};

// Auxillary I/O port
var aux_tty_state = {
	
	// Aux input buffer
	input_buffer: [],
	
	// Printer ready flag
	r_printer_flag: 1,
	
	// Printer delay constant
	printer_delay: 0,
	
	// Keyboard ready flag
	r_keyboard_flag: 1,
	
	// Keyboard buffer
	r_keyboard_buffer: 0,
	
	// Keyboard input delay
	keyboard_delay: 0
};

// RB disk drive
const RB_DEVICE_ID = 071;
const RB_DRQ_PRIORITY = 1;
const RB_STAT_EF = 17;
const RB_STAT_PARITY = 16;
const RB_STAT_IADDR = 15;
const RB_STAT_TIMING = 14;
const RB_STAT_NREADY = 13;
const RB_STAT_DONE = 12;
const RB_STAT_INTEN = 11;
const RB_STAT_BUSY = 10;
const RB_STAT_RW = 9;

const RB_STAT_ERRFLG = (1 << RB_STAT_PARITY) | (1 << RB_STAT_IADDR) | (1 << RB_STAT_TIMING) | (1 << RB_STAT_NREADY);
const RB_STAT_XOR = (1 << RB_STAT_INTEN) | (1 << RB_STAT_BUSY) | (1 << RB_STAT_RW);
const RB_STAT_UNUSED = 0777;

var rb_state = {
	
	// Track / sector register
	r_rb_tsa: 0,
	
	// Memory address
	r_rb_addr: 0,
	
	// Word count
	r_rb_wc: 0,
	
	// Disk image pointer
	r_rb_pointer: 0,
	
	// RB disk image
	rb_data: [],
	
	// RB transfer pending
	rb_pending: 0,
	
	// RB data buffer
	r_rb_buffer: 0,
	
	// Status register
	r_rb_status: 0
	
};

var device_states = {
	
	// Interrupt signal
	r_interrupt_req: 0,
	
	// System flag states
	sysflag: sysflag_state,
	
	// Device request chain
	drq: drq_state,
	
	// Real time clock
	rtc: rtc_state,
	
	// Paper tape state
	ppt: ppt_state,
	
	// Teleprinter state
	tty: tty_state,
	aux_tty: aux_tty_state,
	
	// RB disk state
	rb: rb_state,
	
	// Last pulse states
	last_iot_pulse_state: 0,
	last_drq_pulse_state: 0,
	last_jmp_i_pulse_state: 0,
	last_read_in_pulse_state: 0
};

const IOT_ISR_DEVICE_FIELD = 6;
const IOT_ISR_SUBDEVICE_FIELD = 4;
const IOT_ISR_PULSE_FIELD = 0;



/*
 * Latching phase of I/O device update
 * At this point, any signals will be treated as canonical and flags will be updated
 */
function io_latch(cpu, devices) {

		// Unpack all IOT related commands
	let iot_cmd = cpu.r_state[3];
	let iot_pulse = getbit(iot_cmd, IOT_PULSE, 1);
	let dev_req_grant = getbit(iot_cmd, DEV_REQ_GRANT, 1);
	let req_addr_phase = getbit(iot_cmd, REQ_ADDR_PHASE, 1);
	let jmp_i_detect = getbit(iot_cmd, JMP_I_DETECT, 1);
	let interrupt_detect = getbit(iot_cmd, INTERRUPT_DETECT, 1);
	let read_in_pulse = getbit(iot_cmd, READ_IN_PULSE, 1);
	
	let data = cpu.r_reg_wrtbk;
	let addr = cpu.s_addr_bus;
	
	let device = getbit(addr, IOT_ISR_DEVICE_FIELD, 6);
	let subdevice = getbit(addr, IOT_ISR_SUBDEVICE_FIELD, 2);
	let pulse = getbit(addr, IOT_ISR_PULSE_FIELD, 3);
	
	switch (device) {
		
		// Paper tape reader
		case PPTR_DEVICE_ID:
			
			break;
			
		// TTY printer
		case TTY_PRINT_DEVICE_ID:
			
			break;
		
		default:
			break;
	}
	
	// Update DRQ priority logic (if allowed)
	let drq_grant = getbit(iot_cmd, DEV_REQ_GRANT, 1);
	let drq = devices.drq;
	if (!drq_grant) {
		// If a DRQ is not happening, update the priorities
		let i = 0;
		for (i = 0; i < 8; i++) {
			if (drq.devices[i].r_drq)
				break;
		}
		
		// Is one of the devices requesting an action?
		if (i < 8) {
			// Set DRQ value
			drq.r_selected_dev = i;
			drq.r_drq = 1;
			drq.r_req_dma = drq.devices[i].r_req_dma;
			drq.r_req_dev_chan = drq.devices[i].r_req_dev_chan;
			
		} else {
			// Reset DRQ
			drq.r_drq = 0;
			drq.r_req_dma = 0;
			drq.r_req_dev_chan = 0;
			
		}
	}
	
}

/*
 * Propagation phase of I/O device update
 * After completion, CPU device bus and associated flags are expected to be updated
 */
function io_propagate(cpu, devices) {
	
	// Unpack all IOT related commands
	let iot_cmd = cpu.r_state[3];
	let iot_pulse = getbit(iot_cmd, IOT_PULSE, 1);
	let dev_req_grant = getbit(iot_cmd, DEV_REQ_GRANT, 1);
	let req_addr_phase = getbit(iot_cmd, REQ_ADDR_PHASE, 1);
	let jmp_i_detect = getbit(iot_cmd, JMP_I_DETECT, 1);
	if (jmp_i_detect) {
		//console.log("!");
	}
	let interrupt_detect = getbit(iot_cmd, INTERRUPT_DETECT, 1);
	let read_in_pulse = getbit(iot_cmd, READ_IN_PULSE, 1);
	let read_in_clear_pulse = (read_in_pulse && getbit(cpu.r_state[2], 7, 1)) ? 1 : 0;
	let increment_zero_pulse = (getbit(cpu.r_state[2], 7, 1) && cpu.r_reg_zero) ? 1 : 0;
	
	
	let data_in = cpu.r_reg_wrtbk;
	let addr = cpu.s_addr_bus;
	
	// IOT addressing
	let device = getbit(addr, IOT_ISR_DEVICE_FIELD, 6);
	let subdevice = getbit(addr, IOT_ISR_SUBDEVICE_FIELD, 2);
	let pulse = getbit(addr, IOT_ISR_PULSE_FIELD, 3);
	
	// Writeback external value?
	let extrn = 0;
	
	// Skip or wait?
	let skip = 0;
	let wait = 0;
	
	// Check for rising and falling edge
	let iot_rising = (!devices.last_iot_pulse_state && iot_pulse) ? 1 : 0;
	let iot_falling = (devices.last_iot_pulse_state && !iot_pulse) ? 1 : 0;
	let drq_rising = (!devices.last_drq_pulse_state && dev_req_grant) ? 1 : 0;
	let drq_falling = (devices.last_drq_pulse_state && !dev_req_grant) ? 1 : 0;
	let jmp_i_rising = (!devices.last_jmp_i_pulse_state && jmp_i_detect) ? 1 : 0;
	let jmp_i_falling = (devices.last_jmp_i_pulse_state && !jmp_i_detect) ? 1 : 0;
	let read_in_rising = (!devices.last_read_in_pulse_state && read_in_pulse) ? 1 : 0;
	let read_in_falling = (devices.last_read_in_pulse_state && !read_in_pulse) ? 1 : 0;
	
	// Propagate DRQ signals
	let drq = devices.drq;
	for (let i = 0; i < 8; i++) {
		drq.devices[i].s_drq_grant = (dev_req_grant && drq.r_selected_dev == i) ? 1 : 0;
	}
	
	// RTC DRQ handler
	if (drq.devices[RTC_DRQ_PRIORITY].s_drq_grant) {

		// Async register reset
		drq.devices[RTC_DRQ_PRIORITY].r_drq = 0;
		
		// Set add-to-memory address
		cpu.s_device_bus = assert(cpu.s_device_bus, 00007);
		
		// Set extrn
		extrn = 1;
		
		// Check increment zero pulse
		if (increment_zero_pulse) {
			devices.rtc.r_rtc_flag = 1;
		}
	}
	
	// RB DRQ handler
	if (drq.devices[RB_DRQ_PRIORITY].s_drq_grant) {

		rb = devices.rb;

		// Async register reset
		drq.devices[RB_DRQ_PRIORITY].r_drq = 0;
		
		// Set address or data
		if (req_addr_phase) {
			cpu.s_device_bus = assert(cpu.s_device_bus, rb.r_rb_addr);
			extrn = 1;
		} else {
			if (!getbit(rb.r_rb_status, RB_STAT_RW, 1)) {
				// Read bit
				//console.log("Placing " + oct18(rb.r_rb_buffer) + " onto device bus");
				cpu.s_device_bus = assert(cpu.s_device_bus, rb.r_rb_buffer);
				extrn = 1;
			} else {
				// Write bit
				rb.r_rb_buffer = data_in;
			}
		}
		
		
		
		// Check increment zero pulse
		if (increment_zero_pulse) {
			devices.rtc.r_rtc_flag = 1;
		}
	}
	
	// READ-IN logic
	if (read_in_pulse) {
		ppt = devices.ppt;
		
		// Always put the PPTR buffer on the device bus
		extrn = 1;
		cpu.s_device_bus = assert(cpu.s_device_bus, ppt.r_pptr_buffer);
		
		// Set the reader mode to PPTR_MODE_BINARY to get a full word
		if (read_in_rising) {
			ppt.pptr_mode = PPTR_MODE_BINARY;
			ppt.pptr_counter = 0;
		}
		
		// Reset the flag at the end of the pulse
		if (read_in_clear_pulse) {
			ppt.r_pptr_flag = 0;
		}
		
		if (ppt.r_pptr_flag) {
			if (ppt.pptr_stop) {
				skip = 1;
			} else {
				wait = 1;
			}
		}
	}
	
	// Handle activites
	switch (device) {
		
		
		// RB disk drive
		case RB_DEVICE_ID:
		
			rb = devices.rb;
			if (iot_rising) {
				//console.log("RB IOT: " + device + ", " + subdevice + ", "  + pulse);
			}
			
			if (pulse & 001) {
				if (subdevice == 0 && iot_falling) {
					// Clear error bits and done
					rb.r_rb_status = rb_set_ef(rb.r_rb_status & ~(RB_STAT_ERRFLG | (1 << RB_STAT_DONE)));
				}
				if (subdevice == 1 && iot_pulse) {
					// Skip if error bits or done
					if (rb.r_rb_status & (RB_STAT_ERRFLG | (1 << RB_STAT_DONE))) {
						skip = 1;
					}
				}
				if (subdevice == 2 && iot_falling) {
					// Clear status register
					rb.r_rb_status = 0;
				}
			}
			
			if (pulse & 002) {
				if (subdevice == 0 && iot_pulse) {
					// Assert track/sector address
					cpu.s_device_bus = assert(cpu.s_device_bus, rb.r_rb_tsa);
				}
				if (subdevice == 1 && iot_pulse) {
					// Assert word count
					cpu.s_device_bus = assert(cpu.s_device_bus, rb.r_rb_wc);
				}
				if (subdevice == 2 && iot_falling) {
					// Write memory address
					rb.r_rb_addr = data_in & 077777;
					
				}
			}
			
			if (pulse & 004) {
				if (subdevice == 0 && iot_falling) {
					console.log("Writing TSA register with data " + data_in.toString(16) + "  @" + oct18(cpu_state.r_reg_pc-1));
					sector_ones = getbit(data_in, 0, 4);
					sector_tens = getbit(data_in, 4, 4);
					track_ones = getbit(data_in, 8, 4);
					track_tens = getbit(data_in, 12, 4);
					track_huns = getbit(data_in, 16, 1);
					
					sector = sector_ones + (10 * sector_tens);
					track = track_ones + (10 * track_tens) + (100 * track_huns);
					valid = sector_ones < 10 &&
							sector_tens < 10 &&
							track_ones < 10 &&
							track_tens < 10 &&
							sector < 80 &&
							track < 200;
					if (!valid) {
						// Error!
						// Not a valid address
						console.log("Tried to load invalid address!");
						rb.r_rb_status = rb_set_ef(rb.r_rb_status | (1 << RB_STAT_IADDR));
						breakpoint_addr = cpu_state.r_reg_pc;
					} else {
						
						//console.log("Load sector: " + sector);
						//console.log("Load track: " + track);
						
						// Update track and pointer
						rb.r_rb_pointer = (sector + (80 * track)) * 64;
						rb.r_rb_tsa = data_in & 0377777;
					}
				}
				if (subdevice == 1 && iot_falling) {
					// Write word count
					rb.r_rb_wc = data_in & 0177777;
				}
				if (subdevice == 2 && iot_falling) {
					rb.r_rb_status = rb_set_ef((data_in & ~ RB_STAT_UNUSED) ^ (rb.r_rb_status & RB_STAT_XOR));

					if (getbit(rb.r_rb_status, RB_STAT_BUSY, 1)) {
						console.log("RB Busy Set! RW: " + getbit(rb.r_rb_status, RB_STAT_RW, 1) + " WC: " + oct18(rb.r_rb_wc) + " MA: " + oct18(rb.r_rb_addr) + " PNTR: " + (rb.r_rb_pointer * 4).toString(16));
					}
				}
			}
		
			break;
		
		// API stuff
		// We don't actually API installed, but we still need to handle DBR
		case API_DEVICE_ID:
		
			sysflag = devices.sysflag;
			
			// Always skip for our configuration
			if (pulse & 001 && iot_pulse) {
				skip = 1;
			}
			
			// Do we CAF?
			if (pulse & 002 && iot_pulse) {
				clear_all_flags(devices);
			}
			
			// DBR
			if (pulse & 004 && subdevice & 002 && iot_pulse) {
				// Async set of restore
				//console.log("REST set @" + oct18(cpu_state.r_reg_pc-1));
				sysflag.r_flag_rest_pending = 1;
			}
			
			break;
		
		// Real time clock
		// Also include interrupt stuff
		case RTC_DEVICE_ID:
		
			rtc = devices.rtc;
			sysflag = devices.sysflag;
			
			// Skip if flag is set
			if (pulse & 001 && iot_pulse) {
				//console.log("Skip? " + rtc.r_rtc_flag);
				if (rtc.r_rtc_flag) {
					skip = 1;
				}
			}
			
			// Set interrupts
			if (pulse & 002 && iot_falling) {
				sysflag.r_flag_pi = subdevice & 002 ? 1 : 0;
				
				//console.log("PIE is now " + sysflag.r_flag_pi);
			}
			
			// Set clock enable
			if (pulse & 004 && iot_falling) {
				rtc.r_rtc_enable = subdevice & 002 ? 1 : 0;
				rtc.r_rtc_flag = 0;
				
				//console.log("RTC is now " + rtc.r_rtc_enable);
			}
		
			break;
		
		// Paper tape reader
		case PPTR_DEVICE_ID: 

			ppt = devices.ppt;
		
			// Assert skip flag if needed
			if (pulse & 001 && iot_pulse) {
				if (ppt.r_pptr_flag) {
					skip = 1;
				}
			}
			
			// Reset flag
			if (pulse & 002 && iot_falling) {
				ppt.r_pptr_flag = 0;
			}
			
			// Assert pptr buffer
			if (pulse & 002 && iot_pulse) {
				extrn = 1;
				cpu.s_device_bus = assert(cpu.s_device_bus, ppt.r_pptr_buffer);
			}
			
			// Reset flag and set next write-in mode
			if (pulse & 004 && iot_falling) {
				ppt.r_pptr_flag = 0;
				if (subdevice & 002) {
					ppt.pptr_mode = PPTR_MODE_BINARY;
					ppt.pptr_counter = 0;
				} else {
					ppt.pptr_mode = PPTR_MODE_ALPHA;
					ppt.pptr_counter = 0;
				}
			}
			break;
		
		case TTY_KEYBD_DEVICE_ID:
			
			sysflag = devices.sysflag;
			ppt = devices.ppt;
			rtc = devices.rtc;
			
			// Switch between main and aux TTY
			if (subdevice & 002) {
				tty = devices.aux_tty;
			} else {
				tty = devices.tty;
			}
			
			// Assert skip flag if needed
			if (pulse & 001 && iot_pulse) {
				if (tty.r_keyboard_flag) {
					skip = 1;
				}
			}
			
			// Assert keyboard buffer
			if (pulse & 002 && iot_pulse) {
				extrn = 1;
				cpu.s_device_bus = assert(cpu.s_device_bus, tty.r_keyboard_buffer);
				//console.log("Asserting: " + tty.r_keyboard_buffer);
				tty.r_keyboard_flag = 0;  
			}
			
			// IORS (it's in KEYBD for some reason?)
			if (pulse & 004 && iot_pulse) {
				tty = devices.tty;
				iors = 	(sysflag.r_flag_pi << 17) || 
						(ppt.r_pptr_flag << 16) ||
						(0 << 15) ||
						(tty.r_keyboard_flag << 14) ||
						(tty.r_printer_flag << 13) ||
						(0 << 12) ||
						(rtc.r_rtc_flag << 11) ||
						(rtc.r_rtc_enable << 10) ||
						(0 << 9) ||
						(0 << 8) ||
						(0 << 7) ||
						(0 << 6) ||
						(0 << 5) ||
						(0 << 4) ||
						(0 << 3) ||
						(0 << 2) ||
						(0 << 1) ||
						(0 << 0);
				
				cpu.s_device_bus = assert(cpu.s_device_bus, iors);
				extrn = 1;
			}
			
			break; 
			
		// TTY printer
		case TTY_PRINT_DEVICE_ID:
		
			// Switch between main and aux TTY
			if (subdevice & 002) {
				tty = devices.aux_tty;
			} else {
				tty = devices.tty;
			}
			
			// Check printer ready flag
			if (pulse & 001 && iot_pulse) {
				if (tty.r_printer_flag) {
					skip = 1;
				}
			}
			
			if (pulse & 002 && iot_falling) {
				tty.r_printer_flag = 0;
			}
			
			if (pulse & 004 && iot_falling) {
				if (subdevice & 002) {
					tty.printer_delay = 500;
					aux_output(data_in & 0177);
				} else {
					tty.printer_delay = 10000;
					uart_output(data_in & 0177);
				}
			}
			break;
			
		// Extended memory control
		case MEM_DEVICE_ID:
		
			sysflag = devices.sysflag;
			
			// Check extended memory flag
			if (pulse & 001 && iot_pulse) {
				if (sysflag.r_flag_memm) {
					skip = 1;
				}
			}
			
			// Set extended mode flag
			if (pulse & 002 && iot_falling) {
				sysflag.r_flag_memm = 1;
				//console.log("MEMM on @" + oct18(cpu_state.r_reg_pc-1));
			}
			
			// Reset extended mode flag
			if (pulse & 004 && iot_falling) {
				sysflag.r_flag_memm = 0;
				//console.log("MEMM off @" + oct18(cpu_state.r_reg_pc-1));
			}
			
			// Set EMIR pending
			if (subdevice & 002 && pulse & 002 && iot_pulse) {
				sysflag.r_flag_emir_pending = 1;
				//console.log("EMIR set @" + oct18(cpu_state.r_reg_pc-1));
			}
		
			break;
		
		default:
			if (iot_rising)  {
				console.log("Unknown IOT on device " + oct6(device) + "." + oct6(subdevice) + "." + oct6(pulse) + " with data " + oct18(data_in));
			}
			break;
	}
	
	// Do async reset of PIE if an interrupt is detected
	if (interrupt_detect) {
		devices.sysflag.r_flag_pi = 0;
		devices.sysflag.r_flag_memm = 0;
	}
	
	// Do asyncronous set of MEMM if a JMP I is detected
	if (jmp_i_detect) {
		let memm_bit = getbit(data_in, 16, 1);
		//console.log("Data in: " + data_in);
		
		/*
		if (devices.sysflag.r_flag_rest_pending) {
			console.log("Rest pending");
		}
		if (devices.sysflag.r_flag_emir_pending) {
			console.log("Emir pending");
		}
		*/
	
		// Set coniditons
		if (memm_bit && devices.sysflag.r_flag_rest_pending) {
			devices.sysflag.r_flag_memm = 1;
			//console.log("MEMM set");
		}
		
		// Reset conditions
		if (!memm_bit && (devices.sysflag.r_flag_rest_pending || devices.sysflag.r_flag_emir_pending)) {
			devices.sysflag.r_flag_memm = 0;
			//console.log("MEMM reset");
		}
	}
	
	
	// Do syncronous reset of restore and emir if a JMP I is detected
	if (jmp_i_falling) {
		devices.sysflag.r_flag_rest_pending = 0;
		devices.sysflag.r_flag_emir_pending = 0;
	}
	
	// Create interrupt request signal
	devices.r_interrupt_req = 0;
	if (devices.sysflag.r_flag_pi) {
		devices.r_interrupt_req |= devices.rtc.r_rtc_flag;
		devices.r_interrupt_req |= devices.tty.r_keyboard_flag;
		devices.r_interrupt_req |= devices.tty.r_printer_flag;
		if (getbit(devices.rb.r_rb_status, RB_STAT_INTEN, 1)) {
			devices.r_interrupt_req |= getbit(devices.rb.r_rb_status, RB_STAT_EF, 1) | getbit(devices.rb.r_rb_status, RB_STAT_DONE, 1);
		}
	}
	if (devices.r_interrupt_req) {
		//console.log("IRQ!");
	}
	
	cpu.s_iot_extrn = extrn;
	cpu.s_iot_skip = skip;
	cpu.s_iot_wait = wait;
	devices.last_iot_pulse_state = iot_pulse;
	devices.last_drq_pulse_state = dev_req_grant;
	devices.last_jmp_i_pulse_state = jmp_i_detect;
	devices.last_read_in_pulse_state = read_in_pulse;
}


/* --- DEVICE STUFF --- */

/*
 * Clears all flags
 */
function clear_all_flags(devices) {
	
	console.log("CAF");
	let drq = devices.drq;
	
	// Clear system stuff
	let sysflag = devices.sysflag;
	//sysflag.r_flag_memm = 0;
	
	// Clear RTC stuff
	let rtc = devices.rtc;
	drq.devices[RTC_DRQ_PRIORITY].r_drq = 0;
	r_rtc_flag = 0;
	
	// Clear PPT stuff
	let ppt = devices.ppt;
	ppt.r_pptr_flag = 0;
	ppt.pptr_mode = PPTR_MODE_NULL;
	ppt.pptr_counter = 0;
	
	// Clear TTY
	let tty = devices.tty;
	tty.r_printer_flag = 0;
	tty.r_keyboard_flag = 0;
	
	// Clear AUX
	let aux = devices.aux_tty;
	aux.r_printer_flag = 0;
	aux.r_keyboard_flag = 0;
	aux_reset();
	
	// Clear RB stuff
	let rb = devices.rb;
	rb.r_rb_status = 0;
	drq.devices[RB_DRQ_PRIORITY].r_drq = 0;
	
}

/*
 * Device tick, used for timing certain things
 */
function device_tick(devices) {
	
	// Tick the real time clock
	rtc_tick(devices.rtc, devices.drq);
	
	// Tick the teleprinter subsystem
	tty_tick(devices.tty);
	
	// Tick the auxillary TTY subsystem
	aux_tick(devices.aux_tty);
	
	// Tick the paper tape subsystem
	ppt_tick(devices.ppt);
	
	// Tick the RB disk system
	rb_tick(devices.rb, devices.drq);
}

function rtc_tick(rtc, drq) {
	
	// Check timer
	if (rtc.rtc_timer > RTC_TICK_TIME) {
		
		// If the RTC is enabled, set the DRQ flag
		if (rtc.r_rtc_enable) {
			drq.devices[RTC_DRQ_PRIORITY].r_drq = 1;
		}
		rtc.rtc_timer = 0;
	
	} else {
		
		rtc.rtc_timer++;
	}
	
}

function aux_tick(aux) {
	
	// Check input buffer to see if we should be outputting data
	if (aux.keyboard_delay > 0) {
		aux.keyboard_delay--;
	} else {
		if (aux.input_buffer.length > 0) {
			aux.r_keyboard_flag = 1;
			aux.r_keyboard_buffer = aux.input_buffer.shift();
			aux.keyboard_delay = 500;
		}
	}
	
	// Decrement printer delay value
	if (aux.printer_delay > 0) {
		aux.printer_delay--;
		
		if (aux.printer_delay == 0) {
			aux.r_printer_flag = 1;
		}
	}
}

function tty_tick(tty) {
	
	// Check for character from uart
	if (uartHasCharacter) {
		tty.r_keyboard_flag = 1;
		tty.r_keyboard_buffer = uartChar;
		uartHasCharacter = false;
	}
	
	// Decrement printer delay value
	if (tty.printer_delay > 0) {
		tty.printer_delay--;
		
		if (tty.printer_delay == 0) {
			tty.r_printer_flag = 1;
		}
	}
	
}

function ppt_tick(ppt) {
	
	
	// Below this is all stuff that can be delayed
	if (ppt.pptr_delay > 0) {
		ppt.pptr_delay--;
		return;
	}
	
	// Read in a line from the paper tape
	if (ppt.pptr_pointer < ppt.pptr_data.length && ppt.pptr_mode != PPTR_MODE_NULL) {
		let data = ppt.pptr_data[ppt.pptr_pointer];
		ppt.pptr_pointer++;
		
		if (ppt.pptr_mode == PPTR_MODE_ALPHA) {
			// Alpha read mode
			ppt.r_pptr_buffer = data;
			ppt.r_pptr_flag = 1;
			ppt.pptr_mode = PPTR_MODE_NULL;
			
		} else if (ppt.pptr_mode == PPTR_MODE_BINARY && getbit(data, 7, 1)) {
			// Binary read mode
			ppt.r_pptr_buffer = ppt.r_pptr_buffer << 6;
			ppt.r_pptr_buffer |= getbit(data, 0, 6);
			ppt.r_pptr_buffer &= 0777777;
			ppt.pptr_counter++;
			
			if (ppt.pptr_counter == 3) {
				ppt.r_pptr_flag = 1;
				ppt.pptr_mode = PPTR_MODE_NULL;
				ppt.pptr_stop = getbit(data, 6, 1);
			}
		}
		
		ppt.pptr_delay = PPTR_DELAY_CONST;
	}
}

function rb_tick(rb, drq) {
	
	
	// Check to see if we have completed a DRQ
	if (rb.rb_pending && !drq.r_drq) {
		//console.log("Ending RB transfer");
		rb.rb_pending = 0;
		
		if (getbit(rb.r_rb_status, RB_STAT_RW, 1)) {
			// We did a write
			if (rb.r_rb_pointer % 64 == 0) {
				// Start of sector, truncate sector
				for (i = 0; i < 64; i++) {
					rb.rb_data[rb.r_rb_pointer + i] = 0;
				}
			}
			rb.rb_data[rb.r_rb_pointer] = rb.r_rb_buffer;
			
		}
		
		// Increment pointer
		rb.r_rb_pointer++;
		if (rb.rb_pointer >= 1024000)
			rb.r_rb_pointer = 0;
		
		// Increment address
		rb.r_rb_addr = (rb.r_rb_addr + 1) & 077777;
		
		// Increment word count
		rb.r_rb_wc = (rb.r_rb_wc + 1) & 0177777;
		if (rb.r_rb_wc == 0) {
			// We are done
			rb.r_rb_status &= ~(1 << RB_STAT_BUSY);
			rb.r_rb_status |= 1 << RB_STAT_DONE;
		}
		
		// Decode back into TSA register
		sector = Math.trunc(rb.r_rb_pointer / 64) % 80;
		track = Math.trunc(rb.r_rb_pointer / (64 * 80)) % 200;
		rb.r_rb_tsa =	((sector % 10) << 0) |
						(Math.trunc(sector / 10) << 4) |
						((track % 10) << 8) |
						((Math.trunc(track / 10) % 10) << 12) |
						(Math.trunc(track / 100) << 16);
	}
	
	// Do we need to do something here
	if (getbit(rb.r_rb_status, RB_STAT_BUSY, 1) && !rb.rb_pending) {
		//console.log("Starting RB transfer, RW: " + getbit(rb.r_rb_status, RB_STAT_RW, 1) + ", WC: ");
		if (rb.rb_data.length >= 1024000) {
			// Are we reading or writing?
			if (!getbit(rb.r_rb_status, RB_STAT_RW, 1)) {
				// Read, set up the data buffer
				rb.r_rb_buffer = rb.rb_data[rb.r_rb_pointer];
				//console.log("Buffer is " + oct18(rb.r_rb_buffer) + " from pointer " + rb.r_rb_pointer);
			}
			
			// Start up a DMA DRQ
			drq.devices[RB_DRQ_PRIORITY].r_drq = 1;
			drq.devices[RB_DRQ_PRIORITY].r_req_dma = 1;
			rb.rb_pending = 1;
			
		} else {
			// Were's the data!
			console.log("No data!");
			rb.r_rb_status |= 1 << RB_STAT_NREADY;
			rb.r_rb_status &= ~(1 << RB_STAT_BUSY);
			rb.r_rb_status |= 1 << RB_STAT_DONE;
			rb.r_rb_status = rb_set_ef(rb.r_rb_status);
		}
	}
	
}

function rb_set_ef(status) {
	if (status & RB_STAT_ERRFLG)
		return status | (1 << RB_STAT_EF);
	return status;
}


/* --- AUXILLARY I/O PORT --- */

// Brain-dead disk server data
const BDDS_STATE_READY = -1;
const BDDS_STATE_READ_ADDR = -2;
const BDDS_STATE_WRITE_ADDR = 3;
const BDDS_STATE_READ = 0;
const BDDS_STATE_WRITE = 8192;

const BDDS_READ_BYTE = 0;
const BDDS_READ_WORD = 1;

const BDDS_CMD_READ = 1;
const BDDS_CMD_WRITE = 2;

var bdds_state = BDDS_STATE_READY;
var bdds_read_type = BDDS_READ_BYTE;
var bdds_read_count = 0;
var bdds_value = 0;
var bdds_address = 0;
var bdds_count = 0;
var bdds_buffer = new Array(4096).fill(0);


/*
 * Reset BDDS reset
 */ 
function aux_reset() {
	bdds_state = BDDS_STATE_READY;
	bdds_read_type = BDDS_READ_BYTE;
	bdds_read_count = 0;
}

function aux_output(ch) {
	let aux = device_states.aux_tty;
	let rb = device_states.rb;

	// We only care about the bottom 6 bits
	ch = ch & 077;

	// Are we handling works or bytes?
	if (bdds_read_type == BDDS_READ_WORD) {
		if (bdds_read_count == 0) {
			bdds_value = 0;
		}

		// Insert byte from serial port into word
		bdds_value = (bdds_value >> 6) | (ch << 12);


		bdds_read_count++;

		//console.log("Read count: " + bdds_read_count);
		if (bdds_read_count != 3) {
			return;
		}

	} else {
		bdds_value = ch;
	}

	console.log("Got value: " + bdds_value.toString(8));
	
	if (bdds_state >= BDDS_STATE_WRITE) {
		// Handle incoming data

		let count = (bdds_state - BDDS_STATE_WRITE) - 1;
		if (count < 0) {
			bdds_count = (~bdds_value + 1) & 0777777;
		} else {
			bdds_buffer[bdds_state - 1] = bdds_value;
		}

		// Are we done?
		if (count == bdds_count - 1) {
			// Yes!
			for (let i = 0; i < count; i++) {
				rb.rb_data[(bdds_address * 64) + i] = bdds_buffer[i];
				aux_input(077);
			}

			// Done, return to ready
			bdds_state = BDDS_STATE_READY;
			bdds_read_type = BDDS_READ_BYTE;
		} else {
			// Read another word
			bdds_state++;
			bdds_read_type = BDDS_READ_WORD;
		}
	} else if (bdds_state >= BDDS_STATE_READ) {
		// Handle outgoing data

		let count = (bdds_state - BDDS_STATE_READ);
		if (count == 0) {
			bdds_count = (~bdds_value + 1) & 0777777;
		}

		console.log("Count: " + count);
		aux_input_word(rb.rb_data[(bdds_address * 64) + count])

		if (count == bdds_count - 1) {
			// Done, return to ready
			bdds_state = BDDS_STATE_READY;
			bdds_read_type = BDDS_READ_BYTE;
		} else {
			// Wait to send another word
			bdds_state++;
			bdds_read_type = BDDS_READ_BYTE;
		}
	} else {
		// State machine
		switch (bdds_state) {
			
			case BDDS_STATE_READY:
				
				// Process a command
				switch(bdds_value) {
					case BDDS_CMD_READ:

						console.log("Starting BDDS Read");

						// Perform a read
						bdds_state = BDDS_STATE_READ_ADDR;
						bdds_read_type = BDDS_READ_WORD;
						break;

					case BDDS_CMD_WRITE:

						// Perform a write
						bdds_state = BDDS_STATE_WRITE_ADDR;
						bdds_read_type = BDDS_READ_WORD;
						break;


					default:

						// Reset to ready state
						bdds_state = BDDS_STATE_READY;
						bdds_read_type = BDDS_READ_BYTE;
						break;
				}
				break;

			case BDDS_STATE_READ_ADDR:

				// Save address
				sector_ones = getbit(bdds_value, 0, 4);
				sector_tens = getbit(bdds_value, 4, 4);
				track_ones = getbit(bdds_value, 8, 4);
				track_tens = getbit(bdds_value, 12, 4);
				track_huns = getbit(bdds_value, 16, 1);

				sector = sector_ones + (10 * sector_tens);
				track = track_ones + (10 * track_tens) + (100 * track_huns);
				bdds_address = (sector + (80 * track));

				console.log("Starting read at " + bdds_address);
				console.log("Sector: " + sector + ", Track: " + track);

				bdds_state = BDDS_STATE_READ;
				bdds_read_type = BDDS_READ_WORD;
				break;

			case BDDS_STATE_WRITE_ADDR:

				// Save address
				sector_ones = getbit(bdds_value, 0, 4);
				sector_tens = getbit(bdds_value, 4, 4);
				track_ones = getbit(bdds_value, 8, 4);
				track_tens = getbit(bdds_value, 12, 4);
				track_huns = getbit(bdds_value, 16, 1);

				sector = sector_ones + (10 * sector_tens);
				track = track_ones + (10 * track_tens) + (100 * track_huns);
				bdds_address = (sector + (80 * track));

				bdds_state = BDDS_STATE_WRITE;
				bdds_read_type = BDDS_READ_WORD;
				break;
			
			default:
				aux_reset();
				break;
		}
	}

	// Reset read count
	bdds_read_count = 0;
}

function aux_input_word(word) {
	console.log("Sending: " + word.toString(8));
	aux_input(getbit(word, 12, 6));
	aux_input(getbit(word, 6, 6));
	aux_input(getbit(word, 0, 6));
}

function aux_input(ch) {
	let aux = device_states.aux_tty;
	aux.input_buffer.push(ch);
}

/* --- TERMINAL STUFF --- */

/*
 * Inputs a value into the UART
 */
uartHasCharacter = false;
uartChar = 0;
uartScratchpad = 0; 
function uart_input(ch) {
	uartHasCharacter = true;
	uartChar = ch;
	if (ch != 9) {
		uart_output(ch);
	}
}

/*
 * Ouputs a value to the UART
 */
function uart_output(ch) {
	
	switch (ch) {
		
		case 0x07:
			// Bell
			play_bell.play();
			break;
		
		case 0x08:
			// Backspace
			terminal.value = terminal.value.substring(0, terminal.value.length-1);
			break;
			
		case 0x09:
			// Tab
			terminal.value += "\t";
			break;
			
		case 0x0A:
			// Line Feed
			terminal.value += "\n";
			terminal.scrollTop = terminal.scrollHeight;
			break;
			
		case 0x0D:
			// Carriage Return
			/*
			let str = terminal.value;
			
			// Janky, but kinda emulates the function of carriage return;
			while (str.length > 0 && str.substr(-1) != '\n')
				str = str.substring(0, str.length - 1);
			terminal.value = str;
			*/
			break;
			
		default: // Normal characters
			if (ch > 31 && ch < 127)
				terminal.value += String.fromCharCode(ch);
			break;
	}
}

// On key down event handler
// only really does special keys
terminal.onkeydown = function(e) {
	//console.log(e.keyCode + ", " + e.charCode);
	let ch = (e.keyCode || e.charCode);

	//console.log(ch);
	
	switch (ch) {
		case 8:
			uart_input(8);
			return false;
			
		case 13:
			uart_input(13);
			return false;

		case 17:
			// CTRL+C
			uart_input(3);
			break;

		case 40:
			// CTRL+D
			uart_input(4);
			break;
		
		case 35:
			// TAB
			uart_input(9);
			return false;

		case 34:
			// ALTMODE
			uart_input(125);
			return false;
			
		default:
			break;
	}
}

// On key press event handler
terminal.onkeypress = function(e) {
	let ch = (e.keyCode || e.charCode);

	uart_input(ch);
	
	return false;
}

/* --- DEBUGGING STUFF --- */


// Instruction dump function
dump_core.onclick = function() {
	
	let out = "";
	
	let addr = 0;
	let rowlen = 4;
	for (let i = 0; i < 32768 / rowlen; i++) {
		out += addr.toString(8).padStart(5, "0") + ": ";
		for (let o = 0; o < rowlen; o++) {
			out += cpu_state.r_core[addr].toString(8).padStart(6, "0") + " ";
			addr++;
		}
		out += "\n";
	}
	
	readout.value = out;
}


/* --- FILE LOADING STUFF --- */


// Link "LOAD .PPT" button to file input
mount_ppt.onclick = function() {
	upload_ppt.click();
}

// Rewind PPT in reader
rewind_ppt.onclick = function() {
	ppt_state.pptr_pointer = 0;
}

// Link "LOAD .IMG" button to file input
mount_rb.onclick = function() {
	upload_img.click();
}

// Shove the .PPT into buffer when uploaded
upload_ppt.addEventListener('change', function(e) {
	let pptFile = upload_ppt.files[0];
	

	(async () => {
        let fileContent = new Uint8Array(await pptFile.arrayBuffer());

		// Copy in ppt data and reset pointer
		ppt_state.pptr_data = [];
		for (let i = 0; i < fileContent.length; i++) {
			ppt_state.pptr_data[i] = fileContent[i];
		}
		ppt_state.pptr_pointer = 0;
		alert("Loaded " + ppt_state.pptr_data.length + " bytes");
	})();
});

// Shove the .IMG into an emulated RB drive
upload_img.addEventListener('change', function(e) {
	let imgFile = upload_img.files[0];
	

	(async () => {
        let fileContent = new Uint8Array(await imgFile.arrayBuffer());

		// Load into compact flash image
        let i = 0;
		while (i < fileContent.length && i < (64 * 80 * 200)) {
			p = i * 4;
			rb_state.rb_data[i] = fileContent[p] | (fileContent[p+1] << 8) | (fileContent[p+2] << 16); 
			i += 1;
		}
		while (rb_state.rb_data.length < 1024000) rb_state.rb_data.push(0)
		alert("Loaded " + rb_state.rb_data.length + " words");
		
	})();
});
