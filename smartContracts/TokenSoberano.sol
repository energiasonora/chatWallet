// SPDX-License-Identifier: MIT
pragma solidity 0.8.34;

/// @title  Token soberano
/// @notice Un ERC-20 sin dueño: el suministro se fija al nacer y nadie, nunca,
///         puede crear más, congelar cuentas, pausar ni cambiar el código.
///         No hay "owner", ni "admin", ni proxy. Lo único que se puede hacer
///         con estos tokens es lo que hace su titular: mandarlos, autorizar a
///         otro a moverlos, o quemarlos.
contract TokenSoberano {
    string public name;
    string public symbol;
    uint8 public constant decimals = 18;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    /// @param _name    nombre largo ("Moneda del Barrio")
    /// @param _symbol  símbolo corto ("BARRIO")
    /// @param _supply  cantidad total, en la unidad mínima (con 18 decimales)
    /// @param _to      quién recibe TODO el suministro (puede no ser quien despliega)
    constructor(string memory _name, string memory _symbol, uint256 _supply, address _to) {
        require(_to != address(0), "destino cero");
        name = _name;
        symbol = _symbol;
        totalSupply = _supply;
        balanceOf[_to] = _supply;
        emit Transfer(address(0), _to, _supply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _move(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= value, "sin permiso suficiente");
            allowance[from][msg.sender] = allowed - value;
        }
        _move(from, to, value);
        return true;
    }

    /// @notice Quemar es la única forma de que el suministro cambie: sólo baja,
    ///         y sólo lo decide quien tiene los tokens.
    function burn(uint256 value) external {
        require(balanceOf[msg.sender] >= value, "saldo insuficiente");
        balanceOf[msg.sender] -= value;
        totalSupply -= value;
        emit Transfer(msg.sender, address(0), value);
    }

    function _move(address from, address to, uint256 value) private {
        require(to != address(0), "destino cero");
        require(balanceOf[from] >= value, "saldo insuficiente");
        unchecked {
            balanceOf[from] -= value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
