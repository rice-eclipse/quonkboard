import React from "react";
import {Typography, Box} from "@mui/material";
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';

class Telemetry extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            logs: this.props.dataManager.getLogs(),
            bottom_scroll: true,
        }
        this.scrollRef = React.createRef();
    }

    update(dataManager) {
        this.setState({logs: dataManager.getLogs()});
    }

    handleChangeScroll = (event) => {
        this.setState({bottom_scroll: event.target.checked});
    }

    componentDidUpdate() {
        if (this.state.bottom_scroll) {
            // Only the log box scrolls. scrollIntoView would drag the whole page down too.
            this.scrollRef.current.scrollTop = this.scrollRef.current.scrollHeight;
        }
    }

    addLog = (log) => {
        this.setState((state) => {
            return {logs: [...state.logs, log]}
        });
    }

    logDisplay = (log) => {
        return (
            <div style={{paddingBottom: "14px"}}>
                <Typography>{"[" + log.createdAt.toLocaleString() + "]"}</Typography>
                <Typography>{log.message}</Typography>
            </div>
        )
    }

    render() {
        return (
            <div>
                <Box ref={this.scrollRef} component="div" sx={{ height: 250, overflow: "auto", border: 1, textAlign: "left"}}>
                    {
                        this.state.logs.map((log) => {
                            return this.logDisplay(log);
                        })
                    }
                </Box>
                <FormControlLabel control={<Checkbox checked={this.state.bottom_scroll} onChange={this.handleChangeScroll}/>} label="Scroll to bottom when new content loads" />
            </div>
        );
    }
}

export default Telemetry