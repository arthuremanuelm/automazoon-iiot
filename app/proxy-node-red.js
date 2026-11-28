const net = require("net");

const proxy = net.createServer((celular) => {
    const nodeRed = net.connect(1880, "127.0.0.1");

    celular.pipe(nodeRed);
    nodeRed.pipe(celular);

    celular.on("error", () => nodeRed.destroy());
    nodeRed.on("error", () => celular.destroy());
});

proxy.listen(1881, "0.0.0.0", () => {
    console.log("Ponte para Node-RED ativa na porta 1881");
});
