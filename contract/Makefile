-include .env

.PHONY: build test fmt clean anvil deploy deploy-local

DEFAULT_ANVIL_KEY := 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
RPC_URL ?= http://localhost:8545
PRIVATE_KEY ?= $(DEFAULT_ANVIL_KEY)

build:
	forge build

test:
	forge test

fmt:
	forge fmt

clean:
	forge clean

anvil:
	anvil -m 'test test test test test test test test test test test junk' --block-time 1

deploy:
	forge script script/DeploySayigDocumentAnchor.s.sol:DeploySayigDocumentAnchor \
		--rpc-url $(RPC_URL) \
		--private-key $(PRIVATE_KEY) \
		--broadcast

deploy-local: deploy
